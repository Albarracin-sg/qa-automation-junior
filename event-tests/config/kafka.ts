import { KafkaJS } from '@confluentinc/kafka-javascript';

const { Kafka } = KafkaJS;

/**
 * Minimal telemetry bus used by the event suite.
 *
 * Broker addresses and the topic name come from the environment, never from
 * code, so the same suite can run against the local docker-compose broker or a
 * cloud broker without edits.
 */
export const BROKERS = (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(',');
export const TELEMETRY_TOPIC = process.env.KAFKA_TOPIC ?? 'gps-raw-events';

export interface TelemetryEvent {
  vehicleId: string;
  lat: number;
  lng: number;
  speed: number;
  timestamp: string;
}

export class TelemetryBus {
  private readonly kafka: InstanceType<typeof Kafka>;

  constructor(clientId: string) {
    this.kafka = new Kafka({
      kafkaJS: {
        brokers: BROKERS,
        clientId,
        // Errors only: librdkafka's info chatter (rebalances, bindings) would
        // bury the test output and the report.
        logLevel: 1,
        // Fail fast instead of hanging forever when the broker is down.
        connectionTimeout: 5_000,
        requestTimeout: 10_000,
      },
    });
  }

  /** Creates the topic when it does not exist. Safe to call repeatedly. */
  async ensureTopic(): Promise<void> {
    const admin = this.kafka.admin();
    await admin.connect();
    try {
      const topics = await admin.listTopics();
      if (!topics.includes(TELEMETRY_TOPIC)) {
        await admin.createTopics({
          topics: [{ topic: TELEMETRY_TOPIC, numPartitions: 1, replicationFactor: 1 }],
        });
      }
    } finally {
      await admin.disconnect();
    }
  }

  /** Publishes events keyed by vehicleId, which is what keeps per-vehicle order. */
  async publish(events: TelemetryEvent[]): Promise<void> {
    const producer = this.kafka.producer();
    await producer.connect();
    try {
      await producer.send({
        topic: TELEMETRY_TOPIC,
        messages: events.map((event) => ({
          key: event.vehicleId,
          value: JSON.stringify(event),
        })),
      });
    } finally {
      await producer.disconnect();
    }
  }

  /**
   * Reads events for one vehicle.
   *
   * A fresh consumer group plus `fromBeginning` makes the read independent from
   * whatever ran before: the group has no committed offsets, so it starts at the
   * beginning of the topic and filters by key. Old runs cannot produce a false
   * positive because every run uses a unique vehicleId.
   *
   * Note: `fromBeginning` belongs to the consumer constructor in the
   * @confluentinc/kafka-javascript compatibility layer, not to `subscribe`.
   */
  async collectForVehicle(
    vehicleId: string,
    expected: number,
    timeoutMs = 30_000,
  ): Promise<TelemetryEvent[]> {
    const groupId = `qa-events-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const consumer = this.kafka.consumer({ kafkaJS: { groupId, fromBeginning: true } });

    await consumer.connect();
    await consumer.subscribe({ topics: [TELEMETRY_TOPIC] });

    const received: TelemetryEvent[] = [];

    let timer: NodeJS.Timeout | undefined;
    let resolveDone: () => void = () => undefined;

    const done = new Promise<void>((resolve, reject) => {
      resolveDone = resolve;
      timer = setTimeout(
        () =>
          reject(
            new Error(
              `Timed out after ${timeoutMs}ms: received ${received.length}/${expected} events for ${vehicleId}`,
            ),
          ),
        timeoutMs,
      );
    });

    await consumer.run({
      eachMessage: async ({ message }) => {
        const key = message.key?.toString();
        if (key !== vehicleId || !message.value) {
          return;
        }
        received.push(JSON.parse(message.value.toString()) as TelemetryEvent);
        if (received.length >= expected) {
          resolveDone();
        }
      },
    });

    try {
      await done;
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
      await consumer.disconnect();
    }

    return received;
  }
}
