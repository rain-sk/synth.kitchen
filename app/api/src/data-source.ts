import { DataSource } from "typeorm";
import "reflect-metadata";

import {
  dbLogging as logging,
  pgDbName as database,
  pgHost as host,
  pgPassword as password,
  pgPort as port,
  pgUser as username,
} from "./env.js";

import { AnalyticsEvent } from "./entity/AnalyticsEvent.js";
import { AppInfo } from "./entity/AppInfo.js";
import { EmailCode } from "./entity/EmailCode.js";
import { ErrorEvent } from "./entity/ErrorEvent.js";
import { Patch } from "./entity/Patch.js";
import { Sample } from "./entity/Sample.js";
import { SavedPatchState } from "./entity/SavedPatchState.js";
import { User } from "./entity/User.js";

import { InitialSchema1758462191839 } from "./migration/1758462191839-InitialSchema.js";
import { SeedAdmin1758462225132 } from "./migration/1758462225132-SeedAdmin.js";
import { SeedPatches1758462320300 } from "./migration/1758462320300-SeedPatches.js";
import { RemoveNeedsUpgradeColumn1759697039708 } from "./migration/1759697039708-RemoveNeedsUpgradeColumn.js";
import { AppInfo1761908857941 } from "./migration/1761908857941-AppInfo.js";
import { v0_5_11_1762583925581 } from "./migration/1762583925581-v0.5.11.js";
import { v0_5_12_1762583925582 } from "./migration/1762583925582-v0.5.12.js";
import { FixEmailVerification1764659512400 } from "./migration/1764659512400-FixEmailVerification.js";
import { UserCreatedAt1795040317722 } from "./migration/1795040317722-UserCreatedAt.js";
import { DropPasswordAndAddEmailCodes1795040317723 } from "./migration/1795040317723-DropPasswordAndAddEmailCodes.js";
import { AddAnalyticsAndErrorEvents1797426696214 } from "./migration/1797426696214-AddAnalyticsAndErrorEvents.js";
import { SeedE2EAdmin1797433414117 } from "./migration/1797433414117-SeedE2EAdmin.js";
import { SetNullForkLineageFks1797856808491 } from "./migration/1797856808491-SetNullForkLineageFks.js";
import { AddUserAnalyticsOptOut1797876604607 } from "./migration/1797876604607-AddUserAnalyticsOptOut.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  host,
  port,
  username,
  password,
  database,
  entities: [
    AppInfo,
    User,
    Patch,
    SavedPatchState,
    EmailCode,
    Sample,
    AnalyticsEvent,
    ErrorEvent,
  ],
  migrations: [
    InitialSchema1758462191839,
    SeedAdmin1758462225132,
    SeedPatches1758462320300,
    RemoveNeedsUpgradeColumn1759697039708,
    AppInfo1761908857941,
    v0_5_11_1762583925581,
    v0_5_12_1762583925582,
    FixEmailVerification1764659512400,
    UserCreatedAt1795040317722,
    DropPasswordAndAddEmailCodes1795040317723,
    AddAnalyticsAndErrorEvents1797426696214,
    SeedE2EAdmin1797433414117,
    SetNullForkLineageFks1797856808491,
    AddUserAnalyticsOptOut1797876604607,
  ],
  logging,
});
