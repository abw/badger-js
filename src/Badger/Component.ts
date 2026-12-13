import { addDebug, DebugFunction } from "./Utils/Debug.js";
import { ColorSpec } from "./Utils/Color.js";
import type { Workspace } from "./Workspace.js";

/**
 * Properties for a {@link Component}: configuration data from the
 * component's config file, merged with any properties passed to
 * {@link Workspace.component}.
 */
export type ComponentProps = {
  debug?: boolean,
  debugPrefix?: string,
  debugColor?: ColorSpec,
  [key: string]: unknown,
}

/**
 * A constructor for a {@link Component} (or subclass).
 */
export type ComponentClass<C extends Component = Component> =
  new (workspace: Workspace, props: ComponentProps) => C

/**
 * Base class for components loaded by {@link Workspace.component}.
 * Subclasses can implement `initComponent()` to initialise themselves.
 */
export class Component<P extends ComponentProps = ComponentProps> {
  workspace: Workspace
  props: P
  declare debug: DebugFunction

  constructor(workspace: Workspace, props: P = {} as P) {
    this.workspace = workspace;
    this.props = props;
    addDebug(this, props.debug, props.debugPrefix, props.debugColor);
    this.initComponent(props);
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  initComponent(props: P): void {
    // stub for subclasses
  }
}

export default Component
