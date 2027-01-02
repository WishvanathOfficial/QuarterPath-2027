import type { QueryInterface } from 'sequelize';

export = {
  async up(queryInterface: QueryInterface, Sequelize: typeof import('sequelize').DataTypes) {
    const uuid = { type: Sequelize.UUID, allowNull: false, primaryKey: true };
    const timestamps = {
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('users', {
      id: uuid,
      name: { type: Sequelize.STRING(80), allowNull: false },
      email: { type: Sequelize.STRING(254), allowNull: false, unique: true },
      password_hash: { type: Sequelize.STRING, allowNull: false },
      ...timestamps,
    });
    await queryInterface.createTable('plans', {
      id: uuid,
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      year: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
      vision: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      ...timestamps,
    });
    await queryInterface.addConstraint('plans', {
      fields: ['user_id', 'year'],
      type: 'unique',
      name: 'plans_user_year_unique',
    });
    await queryInterface.createTable('quarters', {
      id: uuid,
      plan_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'plans', key: 'id' },
        onDelete: 'CASCADE',
      },
      number: { type: Sequelize.TINYINT.UNSIGNED, allowNull: false },
      theme: { type: Sequelize.STRING(120), allowNull: false },
      focus: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      ...timestamps,
    });
    await queryInterface.addConstraint('quarters', {
      fields: ['plan_id', 'number'],
      type: 'unique',
      name: 'quarters_plan_number_unique',
    });
    await queryInterface.createTable('goals', {
      id: uuid,
      quarter_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'quarters', key: 'id' },
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(180), allowNull: false },
      life_area: { type: Sequelize.STRING(50), allowNull: false },
      target: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      ...timestamps,
    });
    await queryInterface.createTable('tasks', {
      id: uuid,
      plan_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'plans', key: 'id' },
        onDelete: 'CASCADE',
      },
      goal_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'goals', key: 'id' },
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING(220), allowNull: false },
      scheduled_date: { type: Sequelize.DATEONLY, allowNull: false },
      priority: {
        type: Sequelize.ENUM('low', 'medium', 'high'),
        allowNull: false,
        defaultValue: 'medium',
      },
      status: {
        type: Sequelize.ENUM('planned', 'in_progress', 'completed'),
        allowNull: false,
        defaultValue: 'planned',
      },
      completed_at: { type: Sequelize.DATE, allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      ...timestamps,
    });
    await queryInterface.addIndex('tasks', ['plan_id', 'scheduled_date']);
    await queryInterface.addIndex('tasks', ['goal_id']);
    await queryInterface.createTable('reviews', {
      id: uuid,
      plan_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'plans', key: 'id' },
        onDelete: 'CASCADE',
      },
      type: { type: Sequelize.ENUM('weekly', 'monthly', 'quarterly', 'annual'), allowNull: false },
      period_start: { type: Sequelize.DATEONLY, allowNull: false },
      wins: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      challenges: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      next_steps: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      ...timestamps,
    });
    await queryInterface.addConstraint('reviews', {
      fields: ['plan_id', 'type', 'period_start'],
      type: 'unique',
      name: 'reviews_period_unique',
    });
  },

  async down(queryInterface: QueryInterface) {
    await queryInterface.dropTable('reviews');
    await queryInterface.dropTable('tasks');
    await queryInterface.dropTable('goals');
    await queryInterface.dropTable('quarters');
    await queryInterface.dropTable('plans');
    await queryInterface.dropTable('users');
  },
};
