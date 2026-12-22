import esbuild from "esbuild";
import {
  apiPort,
  adminEmail,
  appOrigin,
  transactionalEmail,
  smtpHost,
  smtpPort,
  dbLogging,
  pgDbName,
  pgHost,
  pgPort,
  healthRoute,
  apiHost,
  apiBase,
} from "./src/env.js";

esbuild
  .build({
    entryPoints: ["./src/index.ts"],
    outdir: "./build",
    external: [
      "express",
      "express-jwt",
      "jsonwebtoken",
      "nodemailer",
      "server-name-gen",
      "typeorm",
      "uuid",
    ],
    bundle: true,
    minify: true,
    keepNames: true,
    sourcemap: false,
    platform: "node",
    target: "esnext",
    format: "esm",
    color: true,
    tsconfig: "./tsconfig.json",
    define: {
      "process.env.API_PORT": `"${apiPort}"`,
      "process.env.ADMIN_EMAIL": `"${adminEmail}"`,
      "process.env.API_HOST": `"${apiHost}"`,
      "process.env.API_BASE": `"${apiBase}"`,
      "process.env.APP_ORIGIN": `"${appOrigin}"`,
      "process.env.TRANSACTIONAL_EMAIL": `"${transactionalEmail}"`,
      "process.env.SMTP_HOST": `"${smtpHost}"`,
      "process.env.SMTP_PORT": `"${smtpPort}"`,
      "process.env.DB_LOGGING": `"${dbLogging}"`,
      "process.env.POSTGRES_DB_NAME": `"${pgDbName}"`,
      "process.env.POSTGRES_HOST": `"${pgHost}"`,
      "process.env.POSTGRES_PORT": `"${pgPort}"`,
      "process.env.HEALTH_ROUTE": `"${healthRoute}"`,
    },
  })
  .then(() => console.log("⚡ Bundle build complete ⚡"))
  .catch(() => {
    process.exit(1);
  });
