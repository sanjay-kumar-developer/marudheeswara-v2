import { createContext, useContext } from 'react'

// Standalone components default to ready; the public shell holds below-fold
// choreography until the short intro has completely exited.
export const MotionReadyContext = createContext(true)
export const useMotionReady = () => useContext(MotionReadyContext)
