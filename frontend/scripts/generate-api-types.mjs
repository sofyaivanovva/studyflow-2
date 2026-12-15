import { readFileSync, writeFileSync } from 'node:fs'

const source = new URL('../../docs/openapi.json', import.meta.url)
const target = new URL('../src/api/types.ts', import.meta.url)
const document = JSON.parse(readFileSync(source, 'utf8'))
const quote = JSON.stringify
const annotationKeywords = [
  'title', 'description', 'example', 'examples', 'format', 'pattern', 'default',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength',
]

function fields(entries) {
  return entries.length ? `{ ${entries.join('; ')} }` : 'Record<string, never>'
}

function field(name, type, optional = false) {
  return `${quote(name)}${optional ? '?' : ''}: ${type}`
}

function schemaType(schema) {
  const supported = ['$ref', 'type', 'const', 'enum', 'properties', 'required', 'items', 'allOf', 'anyOf', 'oneOf', 'additionalProperties']
  for (const keyword of Object.keys(schema)) {
    if (!supported.includes(keyword) && !annotationKeywords.includes(keyword)) {
      throw new Error(`Неподдерживаемое свойство схемы: ${keyword}`)
    }
  }
  if (schema.$ref) {
    const match = /^#\/components\/schemas\/([^/]+)$/.exec(schema.$ref)
    if (!match || !Object.hasOwn(document.components.schemas, match[1])) {
      throw new Error(`Неразрешимая ссылка на схему: ${schema.$ref}`)
    }
    return `components["schemas"][${quote(match[1])}]`
  }
  if (Object.hasOwn(schema, 'const')) return quote(schema.const)
  if (schema.enum) return schema.enum.map((value) => quote(value)).join(' | ')
  if (schema.allOf) return schema.allOf.map((item) => `(${schemaType(item)})`).join(' & ')
  const variants = schema.anyOf ?? schema.oneOf
  if (variants) return variants.map((item) => `(${schemaType(item)})`).join(' | ')
  if (Array.isArray(schema.type)) {
    return schema.type.map((type) => schemaType({ ...schema, type })).join(' | ')
  }
  if (schema.type === 'array') return `Array<${schemaType(schema.items)}>`
  if (schema.type === 'object' || schema.properties) {
    const properties = Object.entries(schema.properties ?? {})
      .map(([name, value]) => field(name, schemaType(value), !schema.required?.includes(name)))
    if (schema.additionalProperties === true) properties.push('[key: string]: unknown')
    if (typeof schema.additionalProperties === 'object') {
      properties.push(`[key: string]: ${schemaType(schema.additionalProperties)}`)
    }
    return fields(properties)
  }
  if (schema.type === 'integer') return 'number'
  if (['string', 'number', 'boolean', 'null'].includes(schema.type)) return schema.type
  throw new Error(`Неподдерживаемая форма схемы: ${quote(schema)}`)
}

function contentType(content) {
  return fields(Object.entries(content).map(([media, value]) => field(media, schemaType(value.schema))))
}

function operationLines(operation) {
  const lines = []
  const locations = new Map()
  for (const parameter of operation.parameters ?? []) {
    const group = locations.get(parameter.in) ?? []
    group.push(parameter)
    locations.set(parameter.in, group)
  }
  if (locations.size) {
    const groups = Array.from(locations, ([location, group]) => field(location, fields(
      group.map(({ name, schema, required }) => field(name, schemaType(schema), !required)),
    ), !group.some(({ required }) => required)))
    lines.push(`      parameters: ${fields(groups)}`)
  }
  if (operation.requestBody) {
    const { content, required } = operation.requestBody
    lines.push(`      ${field('requestBody', fields([field('content', contentType(content))]), !required)}`)
  }
  lines.push('      responses: {')
  for (const [status, response] of Object.entries(operation.responses)) {
    const responseFields = []
    if (response.headers) {
      responseFields.push(field('headers', fields(Object.entries(response.headers)
        .map(([name, header]) => field(name, schemaType(header.schema), !header.required)))))
    }
    responseFields.push(field('content', response.content ? contentType(response.content) : 'never'))
    lines.push(`        ${field(status, fields(responseFields))}`)
  }
  lines.push('      }')
  return lines
}

const lines = ['// Сгенерировано из docs/openapi.json. Команда: node frontend/scripts/generate-api-types.mjs', '',
  'export interface components {', '  schemas: {']
for (const [name, schema] of Object.entries(document.components.schemas)) {
  lines.push(`    ${field(name, schemaType(schema))}`)
}
lines.push('  }', '}', '', 'export interface paths {')
const methods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'])
for (const [path, item] of Object.entries(document.paths)) {
  lines.push(`  ${quote(path)}: {`)
  for (const [method, operation] of Object.entries(item)) {
    if (!methods.has(method)) throw new Error(`Неподдерживаемый элемент пути: ${path} ${method}`)
    lines.push(`    ${method}: {`, ...operationLines(operation), '    }')
  }
  lines.push('  }')
}
lines.push('}', '')
writeFileSync(target, lines.join('\n'))
