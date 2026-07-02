export type RootTabParamList = {
  Home: undefined;
  Programs: undefined;
  Graphs: undefined;
  Bank: undefined;
};

export type RootStackParamList = {
  Tabs: undefined;
  ActiveWorkout: { sessionId: string; templateId: string; templateName: string };
};
