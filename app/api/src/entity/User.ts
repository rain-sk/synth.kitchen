import { IsEmail } from "class-validator";
import {
  CreateDateColumn,
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
} from "typeorm";
import { UserInfoAuthenticated } from "synth.kitchen-shared";

import { Patch } from "./Patch.js";

@Entity()
export class User implements UserInfoAuthenticated {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text", unique: true })
  @IsEmail()
  email!: string;

  @Column({ type: "text", unique: true, nullable: true })
  username!: string | null;

  @Column({
    type: "boolean",
    default: false,
  })
  admin!: boolean;

  @Column({ type: "boolean", default: false })
  verified!: boolean;

  @Column({ type: "boolean", default: false })
  analyticsOptOut!: boolean;

  @CreateDateColumn({ type: "timestamp" })
  createdAt!: Date;

  @Column({ type: "timestamp", nullable: true })
  lastActiveAt!: Date | null;

  @Column({ type: "timestamp", nullable: true })
  suspendedAt!: Date | null;

  @Column({ type: "timestamp", nullable: true })
  deletedAt!: Date | null;

  @OneToMany(() => Patch, (patch) => patch.creator)
  patches!: Promise<Patch[]>;
}
