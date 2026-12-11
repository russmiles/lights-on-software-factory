const CLASSES = ['Undo', 'Repair', 'Migrate', 'Answer'];

/**
 * The four classes of Decision4, from the lowest to the highest: Undo, Repair,
 * Migrate, Answer. A class answers the question "if this turns out to be wrong,
 * what does it take to put it right?", and a higher class takes more.
 *
 * A name is a class only where it is spelt as one of the four, with its
 * capital, so a plan that writes `undo` states no class.
 */
export const decisionClasses = CLASSES;

/**
 * Whether one name is a class of Decision4.
 */
export const isDecisionClass = (name) => CLASSES.includes(name);

/**
 * The rank of one class: 0 for Undo up to 3 for Answer, and -1 for a name that
 * is no class, so a caller compares two classes as numbers.
 */
export const rankOfClass = (name) => CLASSES.indexOf(name);
