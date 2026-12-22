import { createHash, randomInt } from "crypto";
import { AppDataSource } from "../data-source.js";
import { EmailCode } from "../entity/EmailCode.js";
import { User } from "../entity/User.js";
import { UserService } from "./user.service.js";
import { sendCodeEmail } from "../utils/send-email.js";
import { jwtSign } from "../utils/jwt-sign.js";
import { appOrigin } from "../env.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const latencyFloorEnv = parseInt(process.env.REQUEST_CODE_MIN_LATENCY_MS ?? "", 10);
const REQUEST_CODE_MIN_LATENCY_MS = Number.isFinite(latencyFloorEnv) ? latencyFloorEnv : 2000;
const CODE_LENGTH = 6;
const verifyLatencyFloorEnv = parseInt(
  process.env.VERIFY_CODE_MIN_LATENCY_MS ?? "",
  10,
);
// Timing-oracle equalizer (WO-1): verify-code branches differ in DB shape
// (miss vs hit vs wrong-code-delete), so their latency bands do not overlap
// on their own; a floor wide enough to cover the spread makes them indistinguishable.
const VERIFY_CODE_MIN_LATENCY_MS = Number.isFinite(verifyLatencyFloorEnv)
  ? verifyLatencyFloorEnv
  : 500;

export const GENERIC_AUTH_ERROR = "Something went wrong, try again.";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const hashCode = (code: string, userId: string) =>
  createHash("sha256").update(`${code}:${userId}`).digest("hex");

const generateCode = () =>
  String(randomInt(0, 1_000_000)).padStart(CODE_LENGTH, "0");

const testEchoEnabled = () => process.env.TEST_CODE_ECHO === "1" && process.env.NODE_ENV !== "production";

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
    loginCodeId: string,
    code: string,
  ): Promise<{ jwt: string; userId: string } | { error: string }> => {
    const [result] = await Promise.all([
      CodeService.verifyCodeOnce(loginCodeId, code),
      wait(VERIFY_CODE_MIN_LATENCY_MS),
    ]);
    return result;
  };

  private static verifyCodeOnce = async (
    loginCodeId: string,
    code: string,
  ): Promise<{ jwt: string; userId: string } | { error: string }> => {
    const repo = AppDataSource.getRepository(EmailCode);

    if (!loginCodeId || typeof loginCodeId !== "string") {
      return { error: GENERIC_AUTH_ERROR };
    }

    let emailCode: EmailCode | null = null;
    try {
      emailCode = await repo.findOne({
        where: { id: loginCodeId },
        relations: { user: true },
      });
    } catch (e) {
      console.error(e);
    }

    if (!emailCode || emailCode.expiresAt < new Date()) {
      return { error: GENERIC_AUTH_ERROR };
    }

    const userId = emailCode.user?.id;
    if (!userId) {
      return { error: GENERIC_AUTH_ERROR };
    }

    const user = await UserService.getUser({ id: userId });
    if (!user) {
      return { error: GENERIC_AUTH_ERROR };
    }

    const valid = hashCode(code, user.id) === emailCode.codeHash;

    if (!valid) {
      await repo.delete(emailCode.id).catch((e) => console.error(e));
      return { error: GENERIC_AUTH_ERROR };
    }

    try {
      await repo.delete(emailCode.id);
      user.verified = true;
      await AppDataSource.getRepository(User).save(user);
    } catch (e) {
      console.error(e);
      return { error: GENERIC_AUTH_ERROR };
    }

    const jwt = await jwtSign(user);
    return { jwt, userId };
  };
}
