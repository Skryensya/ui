import { Portal as ZagPortal, type PortalProps } from "@zag-js/react";
import { Children, type PropsWithChildren } from "react";

/**
 * Zag's `Portal`, with the same tree shape on the server as in the browser.
 *
 * In the browser Zag portals each child out of an array, and on the server it renders `children` as they
 * came. React counts an array level into `useId`, so every id made INSIDE a portal differed between the
 * server's markup and hydration: a submenu's trigger kept the server's id while its machine looked for
 * another, and the keyboard could not open it. The same held for a caller's own `useId` in any popup.
 */
export function Portal({ children, ...props }: PropsWithChildren<PortalProps>) {
  if (typeof window === "undefined") return <>{Children.map(children, (child) => child)}</>;
  return <ZagPortal {...props}>{children}</ZagPortal>;
}
