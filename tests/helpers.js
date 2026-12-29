import assert from 'node:assert/strict';
import { graphql } from 'graphql';
import { createSchema } from '../src/schema.js';

export async function execute(source, variableValues, schema = createSchema()) {
  return graphql({ schema, source, variableValues });
}

export function assertNoErrors(result) {
  if (result.errors?.length) {
    assert.fail(result.errors[0].message);
  }
}

export function typeName(type) {
  if (type.kind === 'NON_NULL') {
    return `${typeName(type.ofType)}!`;
  }
  if (type.kind === 'LIST') {
    return `[${typeName(type.ofType)}]`;
  }
  return type.name;
}

export async function introspectType(typeNameToLoad, schema = createSchema()) {
  const result = await execute(
    `
    {
      __type(name: "${typeNameToLoad}") {
        name
        kind
        fields {
          name
          args {
            name
            type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }
          }
          type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }
        }
        inputFields {
          name
          defaultValue
          type { kind name ofType { kind name ofType { kind name } } }
        }
        enumValues { name }
      }
    }
  `,
    undefined,
    schema,
  );
  assertNoErrors(result);
  return result.data.__type;
}

export function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

export function fieldMap(typeInfo) {
  return Object.fromEntries(
    (typeInfo.fields ?? typeInfo.inputFields ?? []).map((field) => [
      field.name,
      typeName(field.type),
    ]),
  );
}

export function argMap(typeInfo, fieldName) {
  const field = typeInfo.fields.find((item) => item.name === fieldName);
  return Object.fromEntries(
    (field?.args ?? []).map((arg) => [arg.name, typeName(arg.type)]),
  );
}
