/** ids used to connect a form control to its hint and error (aria-describedby). */
export function getFieldIds(id: string) {
  return { hintId: `${id}-hint`, errorId: `${id}-error` };
}
