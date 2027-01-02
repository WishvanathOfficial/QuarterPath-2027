import type { QueryInterface } from 'sequelize';

export = {
  async up(queryInterface: QueryInterface, Sequelize: typeof import('sequelize').DataTypes) {
    await queryInterface.addColumn('plans', 'last_import', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
  },
  async down(queryInterface: QueryInterface) {
    await queryInterface.removeColumn('plans', 'last_import');
  },
};
