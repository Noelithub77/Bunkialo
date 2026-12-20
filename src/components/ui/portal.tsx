import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

interface PortalContextValue {
  mount: (key: string, node: ReactNode) => void;
  unmount: (key: string) => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: ReactNode }) {
  const [portals, setPortals] = useState<Map<string, ReactNode>>(() => new Map());

  const mount = useCallback((key: string, node: ReactNode) => {
    setPortals((prev) => {
      if (prev.get(key) === node) return prev;
      const next = new Map(prev);
      next.set(key, node);
      return next;
    });
  }, []);

  const unmount = useCallback((key: string) => {
    setPortals((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const contextValue = useMemo(() => ({ mount, unmount }), [mount, unmount]);

  return (
    <PortalContext.Provider value={contextValue}>
      {children}
      <View
        collapsable={false}
        pointerEvents="box-none"
        style={StyleSheet.absoluteFill}
      >
        {Array.from(portals.entries()).map(([key, node]) => (
          <View
            key={key}
            collapsable={false}
            pointerEvents="box-none"
            style={StyleSheet.absoluteFill}
          >
            {node}
          </View>
        ))}
      </View>
    </PortalContext.Provider>
  );
}

export function Portal({ children }: { children: ReactNode }) {
  const context = useContext(PortalContext);
  const key = useId();

  useEffect(() => {
    if (!context) return;
    context.mount(key, children);
  }, [children, context, key]);

  useEffect(() => {
    if (!context) return;
    return () => {
      context.unmount(key);
    };
  }, [context, key]);

  return null;
}
