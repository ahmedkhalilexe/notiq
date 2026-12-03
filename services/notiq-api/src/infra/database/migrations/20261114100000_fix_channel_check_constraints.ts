import type { Knex } from "knex";

// Both tables were created with enum("channel", ["channel", "in_app"]), which
// Postgres stores as a CHECK constraint. The first value was a typo for the
// real channels, so every email/sms template and every subscriber with an
// email or phone failed the check and returned a 500.
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE subscriber_channels
      DROP CONSTRAINT IF EXISTS subscriber_channels_channel_check,
      ADD CONSTRAINT subscriber_channels_channel_check
        CHECK (channel IN ('email', 'sms', 'in_app')),
      ALTER COLUMN channel SET NOT NULL;
  `);

  await knex.raw(`
    ALTER TABLE templates
      DROP CONSTRAINT IF EXISTS templates_channel_check,
      ADD CONSTRAINT templates_channel_check
        CHECK (channel IN ('email', 'sms', 'in_app'));
  `);
}

// The original checks are restored as NOT VALID so that rolling back does not
// fail on email/sms rows written while this migration was applied.
export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE templates
      DROP CONSTRAINT IF EXISTS templates_channel_check,
      ADD CONSTRAINT templates_channel_check
        CHECK (channel IN ('channel', 'in_app')) NOT VALID;
  `);

  await knex.raw(`
    ALTER TABLE subscriber_channels
      ALTER COLUMN channel DROP NOT NULL,
      DROP CONSTRAINT IF EXISTS subscriber_channels_channel_check,
      ADD CONSTRAINT subscriber_channels_channel_check
        CHECK (channel IN ('channel', 'in_app')) NOT VALID;
  `);
}
