interface Document {
  readonly modelContext: {
    registerTool<TArgs extends object>(
      tool: {
        name: string;
        description: string;
        inputSchema: Record<string, unknown>;
        execute: (args: TArgs) => unknown;
      },
      options?: { signal?: AbortSignal },
    ): void | Promise<void>;
  };
}
