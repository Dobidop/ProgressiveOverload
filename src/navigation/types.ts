export type RootTabParamList = {
  Home: undefined;
  Programs: undefined;
  Graphs: undefined;
  Bank: undefined;
};

export type RootStackParamList = {
  Tabs: undefined;
  ActiveWorkout: {
    sessionId: string;
    programId: string;
    templateId: string;
    templateName: string;
  };
  ProgramEditor: { programId: string };
  TemplateEditor: { templateId: string };
  SlotEditor: { slotId: string };
  ExercisePicker: { templateId: string };
  Settings: undefined;
  History: undefined;
  /** pickForProgramId set = choose a library template to copy into that program. */
  TemplateLibrary: { pickForProgramId?: string } | undefined;
};
