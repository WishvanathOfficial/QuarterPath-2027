import type { QueryInterface } from 'sequelize';

import bcrypt from 'bcryptjs';

const userId = '917ad82e-2e3e-4b6c-83b8-d8381740f001';
const planId = '917ad82e-2e3e-4b6c-83b8-d8381740f002';

export = {
  async up(queryInterface: QueryInterface) {
    if (
      !['development', 'test'].includes(process.env.NODE_ENV || '') ||
      !process.env.DEV_SEED_PASSWORD
    )
      throw new Error('Development seeding requires NODE_ENV and DEV_SEED_PASSWORD.');
    const [users] = await queryInterface.sequelize.query('SELECT id FROM users WHERE id = :id', {
      replacements: { id: userId },
    });
    if (users.length) return;
    const now = new Date();
    await queryInterface.bulkInsert('users', [
      {
        id: userId,
        name: 'Development Planner',
        email: 'planner-dev@example.invalid',
        password_hash: await bcrypt.hash(process.env.DEV_SEED_PASSWORD, 12),
        created_at: now,
        updated_at: now,
      },
    ]);
    await queryInterface.bulkInsert('plans', [
      {
        id: planId,
        user_id: userId,
        year: 2027,
        vision: 'Plan and review one quarter at a time.',
        created_at: now,
        updated_at: now,
      },
    ]);
  },
  async down(queryInterface: QueryInterface) {
    await queryInterface.bulkDelete('users', { id: userId });
  },
};
