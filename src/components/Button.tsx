import { forwardRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

const defaultClass = "cta inline-flex bg-brand-solid text-brand-foreground";

type AsAnchor = { href: string } & AnchorHTMLAttributes<HTMLAnchorElement>;

type AsButton = { href?: never } & ButtonHTMLAttributes<HTMLButtonElement>;

type ButtonProps = AsAnchor | AsButton;

const Button = forwardRef<HTMLElement, ButtonProps>(
  ({ className = defaultClass, children, ...props }, ref) => {
    if ("href" in props && props.href !== undefined) {
      return (
        <a
          // SAFETY: The href branch renders the anchor variant of ButtonProps.
          ref={ref as React.Ref<HTMLAnchorElement>}
          className={className}
          {...props}
        >
          {children}
        </a>
      );
    }

    return (
      <button
        // SAFETY: The default branch renders the button variant of ButtonProps.
        ref={ref as React.Ref<HTMLButtonElement>}
        className={className}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button };
