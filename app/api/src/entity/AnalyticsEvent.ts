import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { AnalyticsEventType, AnalyticsMeta } from "synth.kitchen-shared";

@Entity("analytics_event")
@Index("IDX_analytics_event_type_ts", ["type", "ts"])
@Index("IDX_analytics_event_visitor_ts", ["visitorId", "ts"])
export class AnalyticsEvent {
  @PrimaryGeneratedColumn("increment", { type: "bigint" })
  id!: string;

  @Column({ type: "timestamptz", default: () => "now()" })
  ts!: Date;

  @Column({ type: "uuid" })
  visitorId!: string;

  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @Column({ type: "text" })
  type: AnalyticsEventType;

  @Column({ type: "uuid", nullable: true })
  patchId!: string | null;

  @Column({ type: "jsonb", nullable: true })
  meta: AnalyticsMeta | null;
}