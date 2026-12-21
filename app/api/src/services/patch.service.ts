import {
  PatchInfo,
  PatchQuery,
  patchStateNeedsUpgrade,
  randomId,
  randomName,
  upgradePatchState,
} from "synth.kitchen-shared";

import { AppDataSource } from "../data-source";
import { Patch } from "../entity/Patch";
import { User } from "../entity/User";
import { SavedPatchState } from "../entity/SavedPatchState";
import { UnauthorizedError } from "express-jwt";

const uniquePatchId = async () => {
  for (let i = 0; i < 10; i++) {
    const id = randomId();
    if (!(await PatchService.patchExists({ id }))) {
      return id;
    }
  }
  throw new Error("too many retries");
};

const uniquePatchNameAndSlug = async (id: string) => {
  for (let i = 0; i < 10; i++) {
    const name = randomName();
    const idPart = id.split("-")[0];
    const slug = `${name}-${idPart}`;

    if (!(await PatchService.patchExists({ slug }))) {
      return { name, slug };
    }
  }
};

const getPatchParams = (query: PatchQuery): [string, PatchQuery] => {
  let where: string;
  let params: PatchQuery;
  if ("id" in query) {
    where = "patch.id = :id";
    params = { id: query.id };
  } else if ("slug" in query) {
    where = "patch.slug = :slug";
    params = { slug: query.slug };
  } else if ("creatorId" in query) {
    where = "patch.creatorId = :creatorId";
    params = { creatorId: query.creatorId };
  }
  return [where, params];
};

const sanitizeCreator = (patch) => {
  if (!patch || !patch.creator) return patch;
  return {
    ...patch,
    creator: {
      id: patch.creator.id,
    },
  };
};

const sanitizePatch = (patch) => {
  if (!patch) return patch;
  const p = sanitizeCreator(patch);
  if (p.state) {
    p.state = {
      ...p.state,
      patch: p.state.patch ? sanitizePatch(p.state.patch) : null,
      ancestor: p.state.ancestor ? sanitizeSavedPatchState(p.state.ancestor) : null,
      descendants: (p.state.descendants ?? []).map((d) =>
        sanitizeSavedPatchState(d)
      ),
    };
  }
  return p;
};

const sanitizeSavedPatchState = (state) => {
  if (!state) return state;
  return {
    ...state,
    patch: state.patch ? sanitizePatch(state.patch) : null,
    ancestor: state.ancestor ? sanitizeSavedPatchState(state.ancestor) : null,
    descendants: (state.descendants ?? []).map((d) => sanitizeSavedPatchState(d)),
  };
};

const sanitizePatches = (patches) =>
  Array.isArray(patches) ? patches.map((p) => sanitizePatch(p)) : patches;

const validatePatchState = (
  state: any,
  context: { userId: string; patchId?: string },
): void => {
  if (
    !state ||
    typeof state !== "object" ||
    !state.modules ||
    typeof state.modules !== "object"
  ) {
    console.error("patch save rejected: invalid state shape", context);
    throw new Error("invalid patch state");
  }

  const connections = state.connections?.state;
  if (!connections || typeof connections !== "object") {
    return;
  }

  const dangling: string[] = [];
  for (const [key, endpoints] of Object.entries(connections)) {
    const [output, input] = endpoints as [
      { moduleId?: string } | undefined,
      { moduleId?: string } | undefined,
    ];
    if (
      !output?.moduleId ||
      !input?.moduleId ||
      !Object.prototype.hasOwnProperty.call(state.modules, output.moduleId) ||
      !Object.prototype.hasOwnProperty.call(state.modules, input.moduleId)
    ) {
      dangling.push(key);
      delete connections[key];
    }
  }

  if (dangling.length > 0) {
    console.error(
      `patch save validation: dropped ${dangling.length} dangling connection(s)`,
      { ...context, keys: dangling },
    );
  }
};

export class PatchService {
  static patchExists = async (query: PatchQuery): Promise<boolean> => {
    const [where, params] = getPatchParams(query);

    try {
      return await AppDataSource.getRepository(Patch)
        .createQueryBuilder("patch")
        .where(where, params)
        .getExists();
    } catch (error) {
      console.error(error);
    }
    return false;
  };

  static forkPatch = async (
    userId: string,
    patchId: string
  ): Promise<PatchInfo> => {
    const authenticatedUser = await AppDataSource.getRepository(
      User
    ).findOneOrFail({ where: { id: userId } });

    const patchRepository = AppDataSource.getRepository(Patch);
    const originalPatch = await this.getPatch({ id: patchId });

    if (!originalPatch || Array.isArray(originalPatch)) {
      throw new Error("Original patch not found");
    }

    const newPatch = patchRepository.create();
    newPatch.name = originalPatch.name;
    newPatch.slug = `${originalPatch.slug}-fork-${randomId().split("-")[0]}`;
    newPatch.state = originalPatch.state;
    newPatch.samples = originalPatch.samples;
    newPatch.public = originalPatch.public;
    newPatch.creator = authenticatedUser;
    newPatch.forkedFrom = originalPatch;

    return await this.savePatch(userId, newPatch);
  };

  static getPatch = async (
    query: PatchQuery
  ): Promise<Patch | Patch[] | undefined> => {
    const [where, params] = getPatchParams(query);

    try {
      const queryBuilder = AppDataSource.getRepository(Patch)
        .createQueryBuilder("patch")
        .leftJoinAndSelect("patch.creator", "creator")
        .leftJoinAndSelect("patch.state", "state")
        .where(where, params);
      const result = query.creatorId
        ? await queryBuilder.getMany()
        : await queryBuilder.getOneOrFail();
      return query.creatorId ? sanitizePatches(result) : sanitizePatch(result);
    } catch (error) {
      console.error(error);
    }
  };

  static getPatchInfo = async (
    query: PatchQuery
  ): Promise<PatchInfo | PatchInfo[] | undefined> => {
    const [where, params] = getPatchParams(query);

    if (query.random) {
      return await this.getRandomPatch();
    }

    try {
      const queryBuilder = AppDataSource.getRepository(Patch)
        .createQueryBuilder("patch")
        .leftJoinAndSelect("patch.creator", "creator")
        .where(where, params);
      const result = query.creatorId
        ? await queryBuilder.getMany()
        : await queryBuilder.getOneOrFail();
      return query.creatorId ? sanitizePatches(result) : sanitizePatch(result);
    } catch (error) {
      console.error(error);
    }
  };

  static getRandomPatch = async (): Promise<PatchInfo | null> => {
    try {
      const result = await AppDataSource.getRepository(Patch)
        .createQueryBuilder("patch")
        .leftJoinAndSelect("patch.creator", "creator")
        .where({ public: true })
        .andWhere("patch.stateId IS NOT NULL")
        .orderBy("RANDOM()")
        .getOne();
      return sanitizePatch(result);
    } catch (error) {
      console.error(error);
      return null;
    }
  };

  static savePatch = async (
    userId: string,
    patchData: Partial<Patch>
  ): Promise<Patch> => {
    const creator = await AppDataSource.getRepository(User).findOneOrFail({
      where: { id: userId },
    });

    const patch = AppDataSource.getRepository(Patch).create({
      ...patchData,
      id: randomId(),
      creator,
    });

    if (!("slug" in patchData)) {
      const { id, name, slug } = await PatchService.getUniquePatchId();

      patch.id = id;
      patch.name = name;
      patch.slug = slug;
    }

    if (patchStateNeedsUpgrade(patch.state.state)) {
      patch.state.state = upgradePatchState(patch.state.state);
    }

    validatePatchState(patch.state.state, { userId });

    const state = AppDataSource.getRepository(SavedPatchState).create({
      state: { ...patch.state.state, name: patch.name },
    });

    state.patch = null;
    patch.state = null;
    await AppDataSource.getRepository(Patch).save(patch);
    await AppDataSource.getRepository(SavedPatchState).save(state);

    state.patch = patch;
    state.ancestor = patch.forkedFrom?.state ?? null;
    patch.state = state;
    await AppDataSource.getRepository(Patch).save(patch);
    await AppDataSource.getRepository(SavedPatchState).save(state);

    console.log("patch created", { userId, patchId: patch.id });

    return (await this.getPatch({ id: patch.id })) as Patch;
  };

  static updatePatch = async (
    userId: string,
    patchOrId: Patch | string,
    patchData: Partial<Patch>
  ): Promise<Patch> => {
    const patchRepository = AppDataSource.getRepository(Patch);
    const stateRepository = AppDataSource.getRepository(SavedPatchState);

    const existingPatch: Patch =
      typeof patchOrId === "string"
        ? await patchRepository.findOne({ where: { id: patchOrId } })
        : patchOrId;

    if (!existingPatch) {
      throw new Error("Patch not found");
    }

    if (existingPatch.creator.id !== userId) {
      throw new UnauthorizedError(
        "credentials_required",
        new Error("Invalid attempt to update another user's patch.")
      );
    }

    if ("state" in patchData) {
      const existingState = await stateRepository.findOneOrFail({
        where: { id: existingPatch.state.id },
      });
      const newState = stateRepository.create(patchData.state);

      if (patchStateNeedsUpgrade(newState.state)) {
        newState.state = upgradePatchState(newState.state);
      }

      validatePatchState(newState.state, {
        userId,
        patchId: existingPatch.id,
      });

      newState.id = randomId();
      newState.ancestor = existingState;
      newState.patch = existingPatch;
      await stateRepository.save(newState);
      patchData.state = newState;
    }

    await patchRepository.save(Object.assign(existingPatch, patchData));

    console.log("patch updated", { userId, patchId: existingPatch.id });

    const patch = await this.getPatch({ id: existingPatch.id });
    return Array.isArray(patch) ? patch[0] : patch;
  };

  static deletePatch = async (
    userId: string,
    patchId: string
  ): Promise<void> => {
    const patchRepository = AppDataSource.getRepository(Patch);
    const savedPatchStateRepository =
      AppDataSource.getRepository(SavedPatchState);

    const patch = await this.getPatch({ id: patchId });

    if (!patch || Array.isArray(patch)) {
      throw new Error("Patch not found");
    }

    if (patch.creator.id !== userId) {
      throw new UnauthorizedError(
        "credentials_required",
        new Error("Invalid attempt to delete another user's patch.")
      );
    }

    const orphanedStates = await savedPatchStateRepository
      .createQueryBuilder("saved_patch_state")
      .where("saved_patch_state.patchId = :id", { id: patch.id })
      .getMany();

    patch.state = null;
    await patchRepository.save(patch);
    await savedPatchStateRepository.delete(
      orphanedStates.map((savedState) => savedState.id)
    );
    await patchRepository.delete({ id: patch.id });
  };

  static getUniquePatchId = async (): Promise<{
    id: string;
    name: string;
    slug: string;
  }> => {
    const id = await uniquePatchId();
    const { name, slug } = await uniquePatchNameAndSlug(id);
    return { id, name, slug };
  };
}
