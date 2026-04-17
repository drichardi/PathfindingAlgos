import React, { useState, useEffect, useMemo } from 'react';

// --- Configuration & Map Design ---
const COLS = 12;
const ROWS = 8;
const START = { x: 1, y: 3 };
const END = { x: 10, y: 3 };

// Create a wall in the middle, and a mud patch at the top gap.
// This forces algorithms to choose: a short physical path through thick mud, or a long path on clear road.
const WALL_CELLS = new Set(["5,2", "5,3", "5,4", "5,5", "5,6"]);
const MUD_CELLS = new Set(["4,0", "5,0", "6,0", "4,1", "5,1", "6,1"]);

const PHASES = [
  {
    title: "BFS (The Blind Ripple)",
    description: "Breadth-First Search acts like a ripple in a pond. It explores equally in every direction, completely ignoring the cost of terrain. It assumes every step is equal.",
    rule: "Click ALL tiles that are X steps away before clicking any tile that is X+1 steps away.",
    metric: "Steps",
  },
  {
    title: "Dijkstra (The Accountant)",
    description: "Dijkstra's Algorithm fixes BFS by looking at movement cost. It avoids the mud because it is expensive, but it still blindly searches in every direction until it finds the goal.",
    rule: "Always click the available tile with the LOWEST TOTAL COST from the start.",
    metric: "Cost (G)",
  },
  {
    title: "A* (The GPS)",
    description: "A* introduces a 'Heuristic' (H-Cost) — an educated guess of the distance to the goal. By combining the cost from the start (G) with the estimated distance to the goal (H), it makes a bee-line for the end!",
    rule: "Always click the available tile with the LOWEST F-COST (G + H).",
    metric: "F-Cost",
  }
];

export default function AlgorithmShowdown() {
  const [phase, setPhase] = useState(0);
  const [visited, setVisited] = useState({});
  const [openSet, setOpenSet] = useState({});
  const [errorNode, setErrorNode] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [path, setPath] = useState([]);

  // --- Helpers ---
  const isMud = (x, y) => MUD_CELLS.has(`${x},${y}`);
  const isWall = (x, y) => WALL_CELLS.has(`${x},${y}`);
  const getH = (x, y) => Math.abs(x - END.x) + Math.abs(y - END.y);

  // --- Initialization ---
  const initPhase = (pIndex) => {
    setPhase(pIndex);
    setVisited({});
    setCompleted(false);
    setPath([]);
    setErrorNode(null);

    const startKey = `${START.x},${START.y}`;
    const h = pIndex === 2 ? getH(START.x, START.y) : 0;
    
    setOpenSet({
      [startKey]: { g: 0, f: h, parent: null, x: START.x, y: START.y }
    });
  };

  useEffect(() => {
    initPhase(0);
  }, []);

  // --- Game Logic ---
  const currentMinScore = useMemo(() => {
    if (Object.keys(openSet).length === 0) return 0;
    let min = Infinity;
    Object.values(openSet).forEach(node => {
      const score = phase === 0 ? node.g : (phase === 1 ? node.g : node.f);
      if (score < min) min = score;
    });
    return min;
  }, [openSet, phase]);

  const handleCellClick = (x, y) => {
    if (completed) return;
    const key = `${x},${y}`;

    // If locked in an error state, only allow clicking the error node to clear it.
    if (errorNode) {
      if (errorNode.x === x && errorNode.y === y) {
        setErrorNode(null);
      }
      return;
    }

    const targetNode = openSet[key];

    // Invalid selection: Node is not even in the open set (frontier)
    if (!targetNode) {
      if (visited[key]) return; // Already visited
      if (isWall(x, y)) return; // Wall
      setErrorNode({ 
        x, y, 
        message: "This tile is not reachable yet! You must explore outwards from tiles you've already visited." 
      });
      return;
    }

    const targetScore = phase === 0 ? targetNode.g : (phase === 1 ? targetNode.g : targetNode.f);

    // Invalid selection: Node is in open set, but not the correct one to process next
    if (targetScore > currentMinScore) {
      let msg = "";
      if (phase === 0) msg = `BFS Rule: You must explore all tiles ${currentMinScore} steps away before moving to tiles ${targetScore} steps away!`;
      if (phase === 1) msg = `Dijkstra Rule: You must explore the cheapest path. The lowest available cost is ${currentMinScore}, but you clicked one costing ${targetScore}!`;
      if (phase === 2) msg = `A* Rule: You must follow the lowest F-Cost. The lowest available F-Cost is ${currentMinScore}, but you clicked ${targetScore}!`;
      
      setErrorNode({ x, y, message: msg });
      return;
    }

    // --- VALID CLICK! ---
    const newVisited = { ...visited, [key]: targetNode };
    setVisited(newVisited);

    const newOpenSet = { ...openSet };
    delete newOpenSet[key];

    // Check Win Condition
    if (x === END.x && y === END.y) {
      setCompleted(true);
      const newPath = [];
      let curr = targetNode;
      while (curr) {
        newPath.push(`${curr.x},${curr.y}`);
        curr = curr.parent ? newVisited[curr.parent] : null;
      }
      setPath(newPath);
      setOpenSet({}); // Clear remaining
      return;
    }

    // Expand Neighbors
    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    dirs.forEach(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      const nKey = `${nx},${ny}`;

      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !isWall(nx, ny) && !newVisited[nKey]) {
        const moveCost = isMud(nx, ny) ? 5 : 1;
        const cost = phase === 0 ? 1 : moveCost; // BFS treats all as 1
        const tentativeG = targetNode.g + cost;

        if (!newOpenSet[nKey] || tentativeG < newOpenSet[nKey].g) {
          const h = phase === 2 ? getH(nx, ny) : 0;
          newOpenSet[nKey] = {
            x: nx, y: ny,
            g: tentativeG,
            f: tentativeG + h,
            parent: key
          };
        }
      }
    });

    setOpenSet(newOpenSet);
  };

  const autoSolveStep = () => {
    if (completed || errorNode) return;
    const validKeys = Object.keys(openSet).filter(key => {
      const node = openSet[key];
      const score = phase === 0 ? node.g : (phase === 1 ? node.g : node.f);
      return score === currentMinScore;
    });
    if (validKeys.length > 0) {
      const node = openSet[validKeys[0]];
      handleCellClick(node.x, node.y);
    }
  };

  // --- Rendering ---
  const currentPhaseData = PHASES[phase];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 flex flex-col md:flex-row gap-8 font-sans">
      
      {/* Sidebar / Instructions */}
      <div className="w-full md:w-1/3 flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent mb-2">
            Algorithm Showdown
          </h1>
          <div className="text-sm font-medium text-slate-400 uppercase tracking-widest">
            Phase {phase + 1} of 3
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-xl">
          <h2 className="text-2xl font-bold text-white mb-3">{currentPhaseData.title}</h2>
          <p className="text-slate-300 leading-relaxed mb-6">
            {currentPhaseData.description}
          </p>
          
          <div className="bg-slate-900 rounded-lg p-4 border border-blue-500/30">
            <h3 className="text-blue-400 font-bold mb-1 text-sm uppercase tracking-wide">Your Task</h3>
            <p className="text-sm text-slate-200">{currentPhaseData.rule}</p>
          </div>

          <div className="mt-4 flex items-center justify-between bg-slate-900 rounded-lg p-4 border border-slate-700">
            <span className="text-slate-400 font-medium text-sm">Target {currentPhaseData.metric}:</span>
            <span className="text-2xl font-bold text-emerald-400">
              {completed ? "Done" : currentMinScore}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="font-bold text-slate-300 mb-4 text-sm uppercase tracking-wide">Map Legend</h3>
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex items-center gap-3"><div className="w-6 h-6 rounded bg-emerald-700 border border-emerald-600"></div> Grass (Cost: 1)</div>
            <div className="flex items-center gap-3"><div className="w-6 h-6 rounded bg-amber-900 border border-amber-700"></div> Mud (Cost: 5)</div>
            <div className="flex items-center gap-3"><div className="w-6 h-6 rounded bg-slate-700 border border-slate-600"></div> Wall (Blocked)</div>
            <div className="flex items-center gap-3"><div className="w-6 h-6 rounded bg-cyan-500 border border-cyan-400"></div> Final Path</div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex gap-3">
          <button 
            onClick={() => initPhase(phase)}
            className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
          >
            Restart Phase
          </button>
          {!completed && (
            <button 
              onClick={autoSolveStep}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
            >
              Hint (Solve 1)
            </button>
          )}
        </div>
      </div>

      {/* Main Grid Area */}
      <div className="w-full md:w-2/3 flex flex-col items-center">
        
        {/* Error Overlay / Feedback */}
        <div className="h-20 w-full mb-4 flex items-center justify-center">
          {errorNode ? (
            <div className="bg-red-500/20 border border-red-500 text-red-200 px-6 py-3 rounded-xl animate-bounce text-center max-w-xl">
              <strong>Incorrect!</strong> {errorNode.message}<br/>
              <span className="text-sm opacity-80">Click the pulsing red tile to deselect it and try again.</span>
            </div>
          ) : completed ? (
            <div className="bg-emerald-500/20 border border-emerald-500 text-emerald-300 px-6 py-3 rounded-xl text-center flex items-center gap-6">
              <div>
                <strong className="text-lg block">Path Found!</strong>
                <span className="text-sm">Algorithm successfully simulated.</span>
              </div>
              {phase < 2 ? (
                <button 
                  onClick={() => initPhase(phase + 1)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2 rounded-lg font-bold shadow-lg transition-transform hover:scale-105"
                >
                  Next Phase ➔
                </button>
              ) : (
                <button 
                  onClick={() => initPhase(0)}
                  className="bg-purple-600 hover:bg-purple-500 text-white px-6 py-2 rounded-lg font-bold shadow-lg transition-transform hover:scale-105"
                >
                  Start Over ↺
                </button>
              )}
            </div>
          ) : (
            <div className="text-slate-400 text-center px-4">
              Click the available tiles in the exact order the algorithm would process them. Look at the Target {currentPhaseData.metric}!
            </div>
          )}
        </div>

        {/* The Grid */}
        <div className={`p-4 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 transition-opacity duration-300 ${errorNode ? 'opacity-90' : 'opacity-100'}`}>
          <div 
            className="grid gap-1"
            style={{ 
              gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
              width: 'min(100%, 800px)' 
            }}
          >
            {Array.from({ length: ROWS }).map((_, y) => 
              Array.from({ length: COLS }).map((_, x) => {
                const key = `${x},${y}`;
                const isStart = x === START.x && y === START.y;
                const isEnd = x === END.x && y === END.y;
                const isMudTile = isMud(x, y);
                const isWallTile = isWall(x, y);
                const isErr = errorNode && errorNode.x === x && errorNode.y === y;
                const isVisited = !!visited[key];
                const isOpen = !!openSet[key];
                const isPath = path.includes(key);

                // Determine base visual class
                let bgClass = "bg-emerald-800"; // default unvisited grass
                let cursorClass = "cursor-default";
                let content = null;
                let ringClass = "";
                let hoverClass = "";

                if (isWallTile) {
                  bgClass = "bg-slate-700";
                } else if (isErr) {
                  bgClass = "bg-red-500";
                  cursorClass = "cursor-pointer";
                  ringClass = "ring-4 ring-red-300 animate-pulse z-20";
                } else if (isPath) {
                  bgClass = "bg-cyan-500";
                  ringClass = "ring-2 ring-cyan-200 z-10 scale-[1.02] shadow-lg shadow-cyan-500/50";
                } else if (isStart) {
                  bgClass = "bg-blue-600";
                  content = <span className="text-xl md:text-2xl font-black text-white shadow-sm">S</span>;
                } else if (isEnd) {
                  bgClass = "bg-yellow-500";
                  content = <span className="text-xl md:text-2xl font-black text-black shadow-sm">E</span>;
                  if (isOpen) {
                    cursorClass = "cursor-pointer";
                    ringClass = "ring-2 ring-white/50 animate-pulse";
                  }
                } else {
                  // Interactive Tiles
                  if (!isVisited && !isWallTile) {
                    cursorClass = "cursor-pointer";
                  }

                  if (isVisited) {
                    bgClass = isMudTile ? "bg-amber-600" : "bg-emerald-600";
                  } else if (isOpen) {
                    bgClass = isMudTile ? "bg-amber-700" : "bg-emerald-700";
                    ringClass = "ring-2 ring-white/30 z-10";
                    hoverClass = isMudTile ? "hover:bg-amber-600" : "hover:bg-emerald-600";
                  } else {
                    bgClass = isMudTile ? "bg-amber-900" : "bg-emerald-800";
                    hoverClass = isMudTile ? "hover:bg-amber-800" : "hover:bg-emerald-700";
                  }
                }

                // Node Stats overlay
                const nodeData = visited[key] || openSet[key];
                if (nodeData && !isStart && !isEnd && !isPath) {
                  if (phase === 0 || phase === 1) {
                    content = <span className="font-bold text-white/90 text-sm md:text-base drop-shadow-md">{nodeData.g}</span>;
                  } else {
                    // A* visualization: F in middle, G bottom left, H bottom right
                    content = (
                      <div className="flex flex-col items-center justify-center w-full h-full text-[10px] md:text-xs text-white/90 leading-none">
                        <span className="font-bold text-sm md:text-base mb-1 drop-shadow-md">{nodeData.f}</span>
                        <div className="flex w-full justify-between px-1 md:px-2 opacity-75 font-medium">
                          <span>{nodeData.g}</span>
                          <span>{nodeData.f - nodeData.g}</span>
                        </div>
                      </div>
                    );
                  }
                }

                return (
                  <div
                    key={key}
                    onClick={() => handleCellClick(x, y)}
                    className={`
                      relative aspect-square rounded flex items-center justify-center select-none transition-all duration-200
                      ${bgClass} ${cursorClass} ${ringClass} ${hoverClass}
                      ${isPath ? 'scale-[1.05]' : 'scale-100'}
                    `}
                  >
                    {content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
