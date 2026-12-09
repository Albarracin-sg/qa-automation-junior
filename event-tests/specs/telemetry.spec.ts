import { expect, test } from '@playwright/test';
import { validateSchema } from '../../shared/json-schema';
import { TelemetryBus, TELEMETRY_TOPIC, type TelemetryEvent } from '../config/kafka';
import telemetrySchema from '../schemas/telemetry.schema.json' with { type: 'json' };

/**
 * Bonus challenge: Kafka producer + consumer.
 *
 * The producer publishes simulated GPS telemetry to `gps-raw-events` and the
 * consumer asserts the message arrives complete and with the expected structure.
 *
 * Isolation strategy: every run uses a fresh vehicleId and a fresh consumer
 * group. The topic is shared and append-only, so filtering by a unique key is
 * what keeps a previous run from satisfying the assertion of this one.
 */
const bus = new TelemetryBus('qa-telemetry-suite');

const uniqueVehicleId = (): string => `VEH-${Date.now()}${Math.floor(Math.random() * 1000)}`;

const buildEvent = (vehicleId: string, speed: number): TelemetryEvent => ({
  vehicleId,
  lat: 4.6,
  lng: -74.08,
  speed,
  timestamp: new Date().toISOString(),
});

test.beforeAll(async () => {
  await bus.ensureTopic();
});

test.describe(`Events | ${TELEMETRY_TOPIC}`, () => {
  test('TC-11 | a published telemetry event arrives complete and well-formed', async () => {
    const vehicleId = uniqueVehicleId();
    const sent = buildEvent(vehicleId, 65);

    await bus.publish([sent]);
    const [received] = await bus.collectForVehicle(vehicleId, 1);

    // Completeness: nothing added, nothing lost, nothing mutated in transit.
    expect(received).toEqual(sent);

    const { valid, errors } = validateSchema(telemetrySchema, received);
    expect(valid, errors).toBe(true);

    expect(received.vehicleId).toBe(vehicleId);
    expect(received.speed).toBe(65);
  });

  test('TC-12 | events for the same vehicle keep their order and each one is valid', async () => {
    const vehicleId = uniqueVehicleId();
    const sent = [buildEvent(vehicleId, 10), buildEvent(vehicleId, 20), buildEvent(vehicleId, 30)];

    await bus.publish(sent);
    const received = await bus.collectForVehicle(vehicleId, sent.length);

    expect(received.map((event) => event.speed)).toEqual([10, 20, 30]);
    expect(received).toEqual(sent);

    for (const event of received) {
      const { valid, errors } = validateSchema(telemetrySchema, event);
      expect(valid, errors).toBe(true);
    }
  });

  test('TC-13 | the contract rejects malformed telemetry', async () => {
    const base = buildEvent('VEH-1', 50);

    const outOfRange = { ...base, lat: 120 };
    const missingField: Record<string, unknown> = { ...base };
    delete missingField.vehicleId;

    expect(validateSchema(telemetrySchema, outOfRange).valid).toBe(false);
    expect(validateSchema(telemetrySchema, missingField).valid).toBe(false);
    expect(validateSchema(telemetrySchema, base).valid).toBe(true);
  });
});
