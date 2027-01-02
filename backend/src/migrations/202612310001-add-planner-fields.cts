import type { QueryInterface } from 'sequelize';

export = {
  async up(queryInterface: QueryInterface, Sequelize: typeof import('sequelize').DataTypes) {
    await queryInterface.createTable('monthly_milestones', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      quarter_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'quarters', key: 'id' },
        onDelete: 'CASCADE',
      },
      month_index: { type: Sequelize.TINYINT.UNSIGNED, allowNull: false },
      text: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addConstraint('monthly_milestones', {
      fields: ['quarter_id', 'month_index'],
      type: 'unique',
      name: 'monthly_milestones_quarter_month_unique',
    });
    await queryInterface.addColumn('tasks', 'category', {
      type: Sequelize.STRING(50),
      allowNull: false,
      defaultValue: 'Personal',
    });
    await queryInterface.addColumn('tasks', 'completed_on', {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });
    await queryInterface.addColumn('reviews', 'selected_date', {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });
    await queryInterface.addColumn('reviews', 'period_key', {
      type: Sequelize.STRING(32),
      allowNull: true,
    });
  },
  async down(queryInterface: QueryInterface) {
    await queryInterface.removeColumn('reviews', 'period_key');
    await queryInterface.removeColumn('reviews', 'selected_date');
    await queryInterface.removeColumn('tasks', 'completed_on');
    await queryInterface.removeColumn('tasks', 'category');
    await queryInterface.dropTable('monthly_milestones');
  },
};
