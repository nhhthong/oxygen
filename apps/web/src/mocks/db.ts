/** In-memory mock data. Lives as long as the page: a full reload resets it. */
export type MockUser = {id: string; name: string; email: string; password: string};

export const db = {
  users: [{id: 'u_ada', name: 'Ada Lovelace', email: 'ada@oxygen.dev', password: 'oxygen-demo'}] as MockUser[],
  passwordResets: [] as string[],
};
