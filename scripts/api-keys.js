require('dotenv/config')

const { Command } = require('commander')
const { sequelize } = require('../src/db/sequelize')
const ApiKey = require('../src/db/models/ApiKey')

const NAME_PATTERN = /^[\w.-]+$/
// keeps a key safe to be placed into the Nginx map as is
const KEY_PATTERN = /^[\w.~+/=:-]+$/

async function findByName(name) {
  const apiKey = await ApiKey.findOne({ where: { name } })
  if (!apiKey) {
    throw new Error(`API key "${name}" not found`)
  }

  return apiKey
}

async function create(name, key = ApiKey.generateKey()) {
  if (!NAME_PATTERN.test(name)) {
    throw new Error('Name can only contain letters, digits, "_", "." and "-"')
  }

  if (!KEY_PATTERN.test(key)) {
    throw new Error('Key can only contain letters, digits and "_.~+/=:-"')
  }

  if (await ApiKey.findOne({ where: { name } })) {
    throw new Error(`API key "${name}" already exists`)
  }

  if (await ApiKey.findOne({ where: { key } })) {
    throw new Error('This key is already in use')
  }

  const apiKey = await ApiKey.create({ name, key })
  console.log(apiKey.key)
}

async function list({ showKeys }) {
  const apiKeys = await ApiKey.findAll({ order: [['name', 'ASC']] })

  console.table(apiKeys.map(item => ({
    name: item.name,
    key: showKeys ? item.key : `${item.key.slice(0, 6)}…`,
    enabled: item.enabled,
    created_at: item.created_at.toISOString()
  })))
}

async function setEnabled(name, enabled) {
  const apiKey = await findByName(name)
  await apiKey.update({ enabled })
  console.log(`API key "${name}" is ${enabled ? 'enabled' : 'disabled'}`)
}

async function remove(name) {
  const apiKey = await findByName(name)
  await apiKey.destroy()
  console.log(`API key "${name}" is deleted`)
}

// Prints the Nginx `map` which sets $api_key_ok to 1 for the enabled keys
async function exportNginx() {
  const apiKeys = await ApiKey.getEnabled()
  const lines = [
    'map $http_apikey $api_key_ok {',
    '    default 0;',
    ...apiKeys.map(item => `    "${item.key}" 1; # ${item.name}`),
    '}'
  ]

  console.log(lines.join('\n'))
}

const program = new Command()
  .description('Manage the API keys checked by Nginx')

program.command('create <name> [key]')
  .description('create a key and print it, generates the key unless it is given')
  .action((name, key) => create(name, key))

program.command('list')
  .description('list the keys')
  .option('-s --show-keys', 'print full keys')
  .action(list)

program.command('disable <name>')
  .description('disable a key')
  .action(name => setEnabled(name, false))

program.command('enable <name>')
  .description('enable a key')
  .action(name => setEnabled(name, true))

program.command('delete <name>')
  .description('delete a key')
  .action(remove)

program.command('export')
  .description('print the Nginx map of the enabled keys')
  .action(exportNginx)

async function start() {
  try {
    await ApiKey.sync()
    await program.parseAsync(process.argv)
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  } finally {
    await sequelize.close()
  }
}

module.exports = start()
