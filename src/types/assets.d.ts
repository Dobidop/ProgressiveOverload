// Raw .sql files are inlined as strings by babel-plugin-inline-import (Drizzle migrations).
declare module '*.sql' {
  const content: string;
  export default content;
}
