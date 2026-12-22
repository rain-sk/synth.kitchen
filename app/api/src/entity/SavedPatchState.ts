import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import {
  PatchState,
  PATCH_STATE_VERSIONS,
} from "synth.kitchen-shared";

import { Patch } from "./Patch.js";

@Entity()
export class SavedPatchState {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @CreateDateColumn({ type: "timestamp" })
  createdAt!: Date;

  @Column({ type: "json", nullable: true })
  state: PatchState;

  @ManyToOne(
    () => SavedPatchState,
    (savedPatchState) => savedPatchState.descendants,
    { onDelete: "SET NULL" },
  )
  @JoinColumn()
  ancestor!: SavedPatchState | null;

  @OneToMany(
    () => SavedPatchState,
    (savedPatchState) => savedPatchState.ancestor
  )
  @JoinColumn()
  descendants!: SavedPatchState[];

  @ManyToOne(() => Patch, (patch) => patch.states)
  @JoinColumn()
  patch!: Patch | null;
}
