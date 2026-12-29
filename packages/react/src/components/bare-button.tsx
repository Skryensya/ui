import { buttonContract, buttonParts } from "@skryensya/core/button";
import type { OptionValue } from "@skryensya/core/contract";
import type { ButtonHTMLAttributes } from "react";

const { variant: variantOption, tone: toneOption, size: sizeOption, appearance: appearanceOption, iconOnly: iconOnlyOption, pressed: pressedOption } =
  buttonContract.options;

export type BareButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  iconOnly?: boolean;
  pressed?: boolean;
  size?: OptionValue<typeof sizeOption>;
  variant?: OptionValue<typeof variantOption>;
};

/*
 * THE BUTTON A COMPONENT DRAWS FOR ITSELF: a chip's remove, a calendar's day, a questionnaire's Next.
 * Button's face and state layer, without the label and loader spans the public `Button` carries for
 * `loading`, which none of these can be. Every contract template that embeds a button writes it this
 * way, so composing the public one left React with two elements per button the contract never names
 * (eighty-eight in one Calendar month). Internal: an app wants `Button`.
 */
export function BareButton({ className, disabled, iconOnly, pressed, size = sizeOption.default, type = "button", variant = variantOption.default, ...props }: BareButtonProps) {
  return (
    <button
      {...props}
      {...(pressed === undefined ? {} : { [pressedOption.attr]: pressed ? pressedOption.trueValue : pressedOption.falseValue })}
      aria-disabled={disabled ? "true" : props["aria-disabled"]}
      className={[buttonParts.root, buttonParts.interactive, className].filter(Boolean).join(" ")}
      data-sk-button=""
      disabled={disabled}
      type={type}
      {...{
        [iconOnlyOption.attr]: iconOnly ? iconOnlyOption.trueValue : undefined,
        [sizeOption.attr]: size,
        [variantOption.attr]: variant,
        [toneOption.attr]: toneOption.default,
        [appearanceOption.attr]: appearanceOption.default,
      }}
    />
  );
}
