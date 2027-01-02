'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('plans', 'last_import', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('plans', 'last_import');
  },
};
