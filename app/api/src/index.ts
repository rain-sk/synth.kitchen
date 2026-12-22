import {
  APP_STATE_VERSION,
  patchStateNeedsUpgrade,
  upgradePatchState,
} from "synth.kitchen-shared";
import { IsNull } from "typeorm";

import { apiHost, apiPort } from "./env.js";
import { AppDataSource } from "./data-source.js";
import { SavedPatchState } from "./entity/SavedPatchState.js";
import { server } from "./server.js";
import { AppInfo } from "./entity/AppInfo.js";

const NUM_RETRIES = 100;

const initDatabaseConnection = async () =>
  new Promise(async (resolve) => {
    console.log("Initiating database connection:");
    let tries = 0;
    const tryInit = async () => {
      try {
        await AppDataSource.initialize();
        console.log("Connected to database");
        resolve(undefined);
      } catch (e) {
        tries += 1;
        if (tries < NUM_RETRIES) {
          setTimeout(tryInit, 100);
        } else {
          console.error(
            `AppDataSource.initialize() failed after ${NUM_RETRIES} attempts.`
          );
          throw e;
        }
      }
    };
    tryInit();
  });

const verifyAppStateVersion = async () => {
  console.log(`App version: ${APP_STATE_VERSION}`);

  const version = await AppDataSource.getRepository(AppInfo).findOneOrFail({
    where: { key: "version" },
  });

  if (version.data !== APP_STATE_VERSION) {
    throw new Error(
      `App version (${APP_STATE_VERSION}) does not match database (${version.data}).`
    );
  }
};

const cleanupStaleData = async () =>
  await AppDataSource.getRepository(SavedPatchState).delete({ patch: IsNull() });

const upgradePatchStates = async () =>
  await AppDataSource.transaction(async (manager) => {
    const stateRepository = manager.getRepository(SavedPatchState);

    const statesToUpgrade = (await stateRepository.find()).filter((entry) =>
      patchStateNeedsUpgrade(entry.state)
    );

    const numberOfStatesToUpgrade = statesToUpgrade.length;
    if (numberOfStatesToUpgrade === 0) {
      return;
    }

    console.log(`Upgrading ${numberOfStatesToUpgrade} saved patch states`);

    const repo = AppDataSource.getRepository(SavedPatchState);
    const failed: SavedPatchState[] = [];
    for (const entry of statesToUpgrade) {
      try {
        entry.state = upgradePatchState(entry.state);
      } catch (e) {
        console.error(
          `Patch state upgrade threw for patch ${entry.patch?.id ?? entry.id}: ${e instanceof Error ? e.message : e}`,
        );
        failed.push(entry);
        continue;
      }
      if (patchStateNeedsUpgrade(entry.state)) {
        console.error(
          `Patch state upgrade incomplete for patch ${entry.patch?.id ?? entry.id}`,
        );
        failed.push(entry);
      }
    }

    const upgradable = statesToUpgrade.filter(
      (entry) => !failed.includes(entry),
    );
    for (const entry of upgradable) {
      await repo.save(entry);
    }

    console.log(
      `Upgraded ${upgradable.length} patch states${failed.length > 0 ? `; skipped ${failed.length} (left un-upgraded, see errors above)` : ""}`,
    );
  });


const initServer = () => {
  server.listen(apiPort, (e) => {
    if (e) {
      console.error(`API failed to listen on port ${apiPort}: ${e.message}`);
      process.exit(1);
    }
    console.log(`API server is online: ${apiHost}`);
  });
};

initDatabaseConnection()
  .then(verifyAppStateVersion)
  .then(cleanupStaleData)
  .then(upgradePatchStates)
  .then(initServer)
  .catch((e) => {
    console.error(e);
    if (e.cause) {
      console.error(JSON.stringify(e.cause));
    }
    process.exit(1);
  });
