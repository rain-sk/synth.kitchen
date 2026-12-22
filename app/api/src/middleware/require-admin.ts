import type { Request, Response, NextFunction } from "express";

import { AppDataSource } from "../data-source.js";

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = (req as Request & { auth?: { id?: string } }).auth;
  if (!auth?.id) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  const rows = await AppDataSource.query(
    `SELECT admin FROM "user" WHERE id = $1 AND "deletedAt" IS NULL`,
    [auth.id]
  );
  if (!rows[0]?.admin) {
    res.status(403).json({ error: "forbidden" });
    return;
  }
  next();
}