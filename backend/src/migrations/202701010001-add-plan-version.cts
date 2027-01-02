import type { QueryInterface } from 'sequelize';

export = {
  async up(queryInterface: QueryInterface, Sequelize: typeof import('sequelize').DataTypes) {
    await queryInterface.addColumn('plans', 'version', {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    });
  },
  async down(queryInterface: QueryInterface) {
    await queryInterface.removeColumn('plans', 'version');
  },
};
