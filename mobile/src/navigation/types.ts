export type RootStackParamList = {
  Login: undefined;
  Contacts: undefined;
  Chat: {
    contactId?: string;
    contactName?: string;
  };
  Settings: undefined;
};
