const crypto = require('crypto')
const SequelizeModel = require('./SequelizeModel')

class ApiKey extends SequelizeModel {

  static init(sequelize, DataTypes) {
    return super.init(
      {
        name: {
          type: DataTypes.STRING,
          allowNull: false,
          unique: true
        },
        // Stored as is, Nginx compares it with the `apikey` header
        key: {
          type: DataTypes.STRING,
          allowNull: false,
          unique: true
        },
        enabled: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        },
        created_at: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: DataTypes.NOW
        }
      },
      {
        sequelize,
        tableName: 'api_keys'
      }
    )
  }

  static generateKey() {
    return crypto.randomBytes(32).toString('hex')
  }

  static getEnabled() {
    return ApiKey.findAll({ where: { enabled: true }, order: [['name', 'ASC']] })
  }

}

module.exports = ApiKey
