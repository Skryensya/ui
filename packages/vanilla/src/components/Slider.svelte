<script lang="ts">
  import { slider } from "@skryensya/core/machines";
  import { sliderAttrs, sliderEvents } from "@skryensya/core/slider";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { bindParts, type PartBinding } from "../runtime/bind-part.svelte";
  import { getRoot, uniqueId } from "../runtime/svelte-hydrate";
  import { selectorsFor } from "@skryensya/core/selectors";

  const root = getRoot();

  /* Derived from the contract's own mount attributes; see `selectorsFor`. */

  const selector = selectorsFor(sliderAttrs);

  const numberAttr = (name: string, fallback: number): number => {
    const raw = root.getAttribute(name);
    const value = Number(raw);
    return raw == null || !Number.isFinite(value) ? fallback : value;
  };

  const control = root.querySelector<HTMLElement>(selector.control);
  const track = root.querySelector<HTMLElement>(selector.track);
  const range = root.querySelector<HTMLElement>(selector.range);
  const thumb = root.querySelector<HTMLElement>(selector.thumb);
  const input = root.querySelector<HTMLElement>(selector.input);

  if (!control) throw new Error("Slider requires a [data-sk-slider-control] element.");
  if (!track) throw new Error("Slider requires a [data-sk-slider-track] element.");
  if (!range) throw new Error("Slider requires a [data-sk-slider-range-part] element.");
  if (!thumb) throw new Error("Slider requires a [data-sk-slider-thumb] element.");

  const min = numberAttr("data-min", 0);
  const max = numberAttr("data-max", 100);
  const step = root.hasAttribute("data-step") ? numberAttr("data-step", 1) : undefined;
  const defaultValue = numberAttr("data-value", min);
  const sliderId = root.id || uniqueId("sk-slider");
  const name = root.getAttribute("data-name") ?? undefined;
  const ariaLabel = root.getAttribute("aria-label") ?? undefined;
  const ariaLabelledBy = root.getAttribute("aria-labelledby") ?? undefined;

  /*
   * The page's writing direction, read once at mount. The machine needs it to turn pointer positions and
   * arrow keys into values, and defaults to `ltr`, which ran an RTL page's slider backwards. It also
   * writes `dir` on every part: `sameDir` puts back only what the author wrote, so the parts inherit.
   */
  const direction = getComputedStyle(root).direction === "rtl" ? ("rtl" as const) : ("ltr" as const);
  const authoredDir = root.getAttribute("dir") ?? undefined;
  const sameDir = (props: object): object => ({ ...props, dir: authoredDir });

  const service = useMachine(slider.machine, () => ({
    id: sliderId,
    dir: direction,
    "aria-label": ariaLabel ? [ariaLabel] : undefined,
    "aria-labelledby": ariaLabelledBy ? [ariaLabelledBy] : undefined,
    defaultValue: [defaultValue],
    disabled: root.hasAttribute("data-disabled"),
    max,
    min,
    name,
    onValueChange(details: { value: number[] }) {
      root.setAttribute("data-value", String(details.value[0] ?? min));
      root.dispatchEvent(new CustomEvent(sliderEvents.valueChange, { bubbles: true, detail: { value: details.value[0] ?? min } }));
    },
    step,
    thumbAlignment: "center" as const,
    thumbSize: { width: 32, height: 32 },
  }));

  const api = $derived(slider.connect(service, normalizeProps));

  const bindings: PartBinding[] = [
    { part: "root", node: () => root, props: () => sameDir(api.getRootProps()) },
    { part: "control", node: () => control, props: () => sameDir(api.getControlProps()), events: true },
    { part: "track", node: () => track, props: () => sameDir(api.getTrackProps()) },
    { part: "range", node: () => range, props: () => sameDir(api.getRangeProps()) },
    {
      part: "thumb",
      node: () => thumb,
      props: () => sameDir(api.getThumbProps({ index: 0 })),
      events: true,
    },
    // Absent when the slider is not in a form, so the guard is the binding rather than an `if`.
    {
      part: "input",
      node: () => input,
      props: () => sameDir(api.getHiddenInputProps({ index: 0, name })),
    },
  ];

  bindParts(bindings);
</script>
