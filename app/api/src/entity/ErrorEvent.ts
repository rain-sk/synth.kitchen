import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity("error_event")
@Index("IDX_error_event_ts", ["ts"])
export class ErrorEvent {
  @PrimaryGeneratedColumn("increment", { type: "bigint" })
  id!: string;

  @Column({ type: "timestamptz", default: () => "now()" })
  ts!: Date;

  @Column({ type: "text" })
  method!: string;

  @Column({ type: "text" })
  route!: string;

  @Column({ type: "integer" })
  statusCode!: number;

  @Column({ type: "text" })
  message!: string;
}