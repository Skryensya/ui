/**
 * ARIA roles the kit already ships a component for, and the signatures that own each. Writing one of
 * these on anything else is a hand-rolled widget: it has the role but none of the keyboard, focus and
 * state the component brings.
 *
 * In Core because two checks read it and must agree: the tree review (`ai-compiler`) and the linter
 * (`eslint-plugin`). `quality.test.ts` checks every owner named here is a real signature.
 */
export const KIT_ROLES: Readonly<Record<string, readonly string[]>> = {
  listbox: ["Listbox", "Select", "Combobox"],
  option: ["Listbox", "Select", "Combobox"],
  combobox: ["Combobox", "Select"],
  menu: ["Menu"],
  menuitem: ["Menu", "Menubar"],
  menubar: ["Menubar"],
  dialog: ["Dialog", "Popover"],
  alertdialog: ["Dialog"],
  tablist: ["Tabs"],
  tab: ["Tabs"],
  tabpanel: ["Tabs"],
  switch: ["Switch"],
  slider: ["Slider"],
  checkbox: ["Checkbox"],
  radiogroup: ["RadioGroup", "Segmented"],
  radio: ["RadioGroup", "Segmented"],
  toolbar: ["Toolbar"],
  tree: ["TreeView"],
  treeitem: ["TreeView"],
  treegrid: ["Treegrid"],
  grid: ["DataGrid"],
  tooltip: ["Tooltip"],
  progressbar: ["Progress"],
  meter: ["Meter"],
  separator: ["Separator"],
  feed: ["Feed"],
};
