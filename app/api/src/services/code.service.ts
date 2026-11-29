import { createHash, randomInt } from "crypto";
import { AppDataSource } from "../data-source";
import { EmailCode } from "../entity/EmailCode";
import { User } from "../entity/User";
import { UserService } from "./user.service";
import { sendCodeEmail } from "../utils/send-email";
import { jwtSign } from "../utils/jwt-sign";
import { appOrigin } from "../env";

const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_LENGTH = 6;
const REQUEST_CODE_MIN_LATENCY_MS = 2000;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const hashCode = (code: string, userId: string) =>
  createHash("sha256").update(`${code}:${userId}`).digest("hex");

const generateCode = () =>
  String(randomInt(0, 1_000_000)).padStart(CODE_LENGTH, "0");

const testEchoEnabled = () => process.env.TEST_CODE_ECHO === "1";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class CodeService {
  static requestCode = async (
    email: string,
  ): Promise<{ loginCodeId?: string; echoCode?: string } | void> => {
    const user = await UserService.createUser(normalizeEmail(email));
    if (!user) {
      return;
    }

    const code = generateCode();
    const codeHash = hashCode(code, user.id);

    try {
      const repo = AppDataSource.getRepository(EmailCode);
      await repo
        .createQueryBuilder()
        .delete()
        .from(EmailCode)
        .where('"userId" = :userId', { userId: user.id })
        .execute();
      const emailCode = repo.create({
        codeHash,
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
        user,
      });
      await repo.save(emailCode);

      await Promise.all([
        sendCodeEmail(user.email, { code, appOrigin }),
        wait(REQUEST_CODE_MIN_LATENCY_MS),
      ]);
      return {
        loginCodeId: emailCode.id,
        ...(testEchoEnabled() ? { echoCode: code } : {}),
      };
    } catch (e) {
      console.error(e);
      return;
    }
  };

  static verifyCode = async (
    email: string,
    code: string,
    loginCodeId?: string,
  ): Promise<{ jwt: string } | { error: string }> => {
    const repo = AppDataSource.getRepository(EmailCode);

    let emailCode: EmailCode | undefined;
    try {
      emailCode = loginCodeId
        ? await repo.findOne({ where: { id: loginCodeId }, relations: ["user"] })
        : undefined;
      if (!emailCode) {
        const user = await UserService.getUser({ email: normalizeEmail(email) });
        if (user) {
          emailCode = await repo.findOne({
            where: { user: { id: user.id } },
            order: { createdAt: "DESC" },
            relations: ["user"],
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    if (!emailCode || emailCode.expiresAt < new Date()) {
      return { error: "Something went wrong, try again." };
    }

    const userId = emailCode.user?.id;
    if (!userId) {
      return { error: "Something went wrong, try again." };
    }

    const user = await UserService.getUser({ id: userId });
    if (!user) {
      return { error: "Something went wrong, try again." };
    }

    if (normalizeEmail(user.email) !== normalizeEmail(email)) {
      return { error: "Something went wrong, try again." };
    }

    const valid = hashCode(code, user.id) === emailCode.codeHash;

    if (!valid) {
      await repo.delete(emailCode.id).catch((e) => console.error(e));
      return { error: "Something went wrong, try again." };
    }

    try {
      await repo.delete(emailCode.id);
      user.verified = true;
      await AppDataSource.getRepository(User).save(user);
    } catch (e) {
      console.error(e);
      return { error: "Something went wrong, try again." };
    }

    const jwt = await jwtSign(user);
    return { jwt };
  };
}
