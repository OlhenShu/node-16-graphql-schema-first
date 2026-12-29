import { makeExecutableSchema } from '@graphql-tools/schema';
import { createData } from './data.js';
import { typeDefs } from './typeDefs.js';
import { createResolvers } from './resolvers.js';

export function createSchema() {
  const data = createData();
  return makeExecutableSchema({
    typeDefs,
    resolvers: createResolvers(data),
  });
}
