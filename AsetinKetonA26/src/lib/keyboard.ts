import { Keyboard } from 'react-native';

/**
 * Props à étaler sur un TextInput pour que la touche « Terminé » du clavier
 * referme celui-ci, sans bouton supplémentaire dans l'interface.
 */
export const keyboardDismissProps = {
  returnKeyType: 'done',
  submitBehavior: 'blurAndSubmit',
  onSubmitEditing: () => Keyboard.dismiss(),
} as const;
