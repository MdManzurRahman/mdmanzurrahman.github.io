# 1D Diffusive Wave Approximation Solver — Project Reference Blueprint

**Baseline Reference Template:** `kinematic_wave_solver.html` (**v1.0 Final Reference**)  
**Objective:** Build a single-page HTML/CSS/JS web application identical in UI, layout, validation, interactive visualizations, animations, and export capabilities to `kinematic_wave_solver.html`, replacing the **Kinematic Wave** physics and numerical solver with the **1D Diffusive Wave Approximation** of the Saint-Venant equations.

---

## 1. Architecture Contract: What Remains 100% Identical vs. What Changes

| Component / Section in `kinematic_wave_solver.html` | Status | Notes for Diffusive Wave Version |
| :--- | :--- | :--- |
| **Single-File Architecture** (Tailwind CDN, Chart.js, Inter + JetBrains Mono) | **Keep Identical** | Self-contained `.html` file, responsive desktop/mobile layout, no external backend |
| **Header & Live Math Formula Bar** | **Update Math** | Display Diffusive Wave PDE + active discrete scheme equation (Explicit, Implicit BTBS+Central, or Crank–Nicolson) |
| **Hydraulic & Grid Inputs** ($\Delta x, \Delta t$, Runtime, $Q^0, B, L, S_0, n$, `min`/`sec` toggle, validation) | **Keep + Extend** | Keep all 8 positive-number inputs + validation; add **Downstream BC ($x_J$)** selector (Zero-Gradient default, or Prescribed Downstream Hydrograph) and optional **Picard Nonlinear Iterations** toggle |
| **Excel-Like Auto-Expanding Left BC Table ($x_0$)** | **Keep Identical** | Same 2-column `(Time min, Q m³/s)` auto-expanding table with Excel/Sheets paste, keyboard navigation, and linear interpolation |
| **Summary KPI Strip** | **Keep + Extend** | Keep $\alpha$, Sections $J$, Time Steps, $Cr_{\max}$, Outlet Peak $Q$, Time to Peak; add **$r_{\max}$** (max diffusion number), **$Pe_{\max}$** (max Grid Péclet number), and **Physical vs. Numerical Diffusivity ($D_{\text{phys}}, D_{\text{num}}$)** badge |
| **Hydrograph Chart ($Q$ vs. $t$) + PNG Export** | **Keep Identical** | Plot every section $x_0 \dots x_{J-1}$ with interactive legend & white-background PNG download |
| **Scrollable Results Table + Precision + CSV Export** | **Keep Identical** | Sticky header & sticky time column, 2/3/4 decimal toggle, full-precision CSV export |
| **Animated Longitudinal Water-Level Profile + GIF Export** | **Keep Identical** | Same bed slope $z_{\text{bed}}(x) = S_0(L-x)$, flow depth $y = \alpha Q^\beta / B$, depth exaggeration (`1×, 5×, 10×, 20×, 50×, 100×`), Play/Pause/Reset, Time Scrubber, Speed Slider (`0.25×–5.00×`), and client-side GIF89a export |
| **Animated Cross-Sectional View Grid ($x_0$ to $x_J$) + GIF Export** | **Keep Identical** | Synchronized rectangular sections with uniform bank height, hatched banks, dashed $y_0$, section-specific dotted $y_{\text{peak}}$ label, live `Depth y / Peak ypeak / Rise Δy / Flow Q`, and DOM-matched GIF89a export |
| **Space-Time Gridded Discretization Diagram + PNG Export** | **Keep + Extend** | Keep IC diamonds ($\diamond$ at $t=0$), U/S BC crosses ($\times$ at $x=0$), Calculated circles ($\circ$), green braces, orange summary box, hover/click inspection, and PNG export; **add Downstream BC markers** along $x = L$ ($j = J-1$) and **update active stencil overlay** to 4-point (Explicit/Implicit) or 6-point I-shaped (Crank–Nicolson) |

---

## 2. Governing Equations (1D Diffusive Wave Approximation)

Starting from the 1D Saint-Venant equations and neglecting local and convective acceleration terms yields the diffusive momentum relation:

$$S_f = S_0 - \frac{\partial y}{\partial x}$$

Combining this with continuity ($\frac{\partial A}{\partial t} + \frac{\partial Q}{\partial x} = 0$) and Manning's equation for a wide/rectangular channel of top width $B$ gives the **1D Nonlinear Advection–Diffusion (Diffusive Wave) PDE**:

$$\frac{\partial Q}{\partial t} + c_k \frac{\partial Q}{\partial x} = D \frac{\partial^2 Q}{\partial x^2}$$

### Local Hydraulic Parameters (Updated at Every Node $j$)

For a rectangular channel of width $B$ (water-surface top width = bottom width), bed slope $S_0$, and Manning's roughness $n$:

1. **Rating Curve Parameters ($A = \alpha Q^\beta$):**
   $$\alpha = \left(\frac{n B^{2/3}}{\sqrt{S_0}}\right)^{3/5}, \qquad \beta = \frac{3}{5} = 0.6$$

2. **Flow Depth & Water Surface Elevation:**
   $$y_j^n = \frac{\alpha (Q_j^n)^\beta}{B}, \qquad z_{\text{bed}}(x_j) = S_0 (L - x_j), \qquad z_{\text{water}}(x_j, t^n) = z_{\text{bed}}(x_j) + y_j^n$$

3. **Local Kinematic Wave Celerity ($c_{k,j}$):**
   $$c_{k,j} = \frac{dQ}{dA} = \frac{1}{\alpha \beta Q_j^{\beta - 1}} \quad \text{(m/s)}$$

4. **Local Hydraulic Diffusivity ($D_j$):**
   $$D_j = \frac{Q_j}{2 B S_0} \quad \text{(m}^2\text{/s)}$$

5. **Local Dimensionless Grid Numbers (with $\Delta t$ strictly in SI seconds):**
   - **Courant Number:** $C_j = c_{k,j} \dfrac{\Delta t}{\Delta x}$
   - **Diffusion Number:** $r_j = D_j \dfrac{\Delta t}{(\Delta x)^2}$
   - **Grid Péclet Number:** $Pe_j = \dfrac{c_{k,j} \Delta x}{D_j} = \dfrac{C_j}{r_j}$

---

## 3. Numerical Schemes & Exact Discrete Formulas

The scheme dropdown (`#schemeSelect`) supports three finite difference schemes, all operating on the uniform grid $x_j = j\Delta x$ ($j = 0, 1, \dots, J-1$) and $t^n = n\Delta t$ ($n = 0, 1, \dots, N_t$).

### Scheme A: Explicit (FTBS Advection + Central Diffusion)

**Discretization:**
$$\frac{Q_j^{n+1} - Q_j^n}{\Delta t} + c_{k,j}\frac{Q_j^n - Q_{j-1}^n}{\Delta x} = D_j \frac{Q_{j+1}^n - 2Q_j^n + Q_{j-1}^n}{(\Delta x)^2}$$

**Direct Explicit Update (for interior nodes $j = 1, \dots, J-2$):**
$$Q_j^{n+1} = (C_j + r_j) Q_{j-1}^n + (1 - C_j - 2r_j) Q_j^n + r_j Q_{j+1}^n$$

* **Stability Criterion (Von Neumann / Positive Weights):**
  $$\max_j \left(C_j + 2r_j\right) \le 1$$
* **Order of Accuracy:** $\mathcal{O}(\Delta t, \Delta x)$ (1st-order advection + 2nd-order diffusion)
* **Numerical Diffusion:** $D_{\text{num}} = \dfrac{c_k \Delta x}{2}(1 - C_r) \implies D_{\text{eff}} = D_{\text{phys}} + D_{\text{num}}$

---

### Scheme B: Implicit (BTBS Advection + Central Diffusion)

**Discretization:**
$$\frac{Q_j^{n+1} - Q_j^n}{\Delta t} + c_{k,j}\frac{Q_j^{n+1} - Q_{j-1}^{n+1}}{\Delta x} = D_j \frac{Q_{j+1}^{n+1} - 2Q_j^{n+1} + Q_{j-1}^{n+1}}{(\Delta x)^2}$$

**Tridiagonal Linear System ($a_j Q_{j-1}^{n+1} + b_j Q_j^{n+1} + c_j Q_{j+1}^{n+1} = d_j$):**

| Coefficient | Formula (Interior Nodes $j = 1, \dots, J-2$) |
| :--- | :--- |
| Sub-diagonal ($a_j$) | $-(C_j + r_j)$ |
| Main diagonal ($b_j$) | $1 + C_j + 2r_j$ |
| Super-diagonal ($c_j$) | $-r_j$ |
| Right-hand side ($d_j$) | $Q_j^n$ |

* **Stability Criterion:** **Unconditionally stable** for all $C_j, r_j > 0$ (strictly diagonally dominant; guaranteed wiggle-free / monotone)
* **Order of Accuracy:** $\mathcal{O}(\Delta t, \Delta x)$
* **Numerical Diffusion:** $D_{\text{num}} = \dfrac{c_k \Delta x}{2}(1 + C_r) \implies D_{\text{eff}} = D_{\text{phys}} + D_{\text{num}}$

---

### Scheme C: Crank–Nicolson ($\theta = \tfrac{1}{2}$, 2nd-Order Implicit)

**Discretization (Centered at $j, n + \frac{1}{2}$):**
$$\frac{Q_j^{n+1} - Q_j^n}{\Delta t} + \frac{c_{k,j}}{2}\left(\frac{Q_{j+1}^{n+1} - Q_{j-1}^{n+1}}{2\Delta x} + \frac{Q_{j+1}^n - Q_{j-1}^n}{2\Delta x}\right) = \frac{D_j}{2}\left(\frac{Q_{j+1}^{n+1} - 2Q_j^{n+1} + Q_{j-1}^{n+1}}{(\Delta x)^2} + \frac{Q_{j+1}^n - 2Q_j^n + Q_{j-1}^n}{(\Delta x)^2}\right)$$

**Tridiagonal Linear System ($a_j Q_{j-1}^{n+1} + b_j Q_j^{n+1} + c_j Q_{j+1}^{n+1} = d_j$):**

| Coefficient | Formula (Interior Nodes $j = 1, \dots, J-2$) |
| :--- | :--- |
| Sub-diagonal ($a_j$) | $-\left(\dfrac{C_j}{4} + \dfrac{r_j}{2}\right)$ |
| Main diagonal ($b_j$) | $1 + r_j$ |
| Super-diagonal ($c_j$) | $\dfrac{C_j}{4} - \dfrac{r_j}{2}$ |
| Right-hand side ($d_j$) | $\left(\dfrac{C_j}{4} + \dfrac{r_j}{2}\right) Q_{j-1}^n + (1 - r_j) Q_j^n + \left(\dfrac{r_j}{2} - \dfrac{C_j}{4}\right) Q_{j+1}^n$ |

* **Stability Criterion:** **Unconditionally stable** for all $C_j, r_j > 0$
* **Oscillation-Free Guidance:** Emit a soft warning if $\max_j Pe_j > 2$ or $\max_j r_j > 1$ (since central advection/time-averaging can introduce minor dispersion wiggles near steep fronts)
* **Order of Accuracy:** **2nd-order** $\mathcal{O}(\Delta t^2, \Delta x^2)$
* **Numerical Diffusion:** **$D_{\text{num}} = 0$** (true physical attenuation $D_{\text{eff}} = D_{\text{phys}}$)

---

## 4. Boundary Conditions & Double Sweep (TDMA) Procedure

Because the diffusive wave equation contains a 2nd-order spatial derivative ($\frac{\partial^2 Q}{\partial x^2}$), it is **parabolic** and requires **both** an upstream and a downstream boundary condition at every time step $n+1$:

1. **Initial Condition ($n = 0$, all $j = 0 \dots J-1$):**
   $$Q_j^0 = Q^0$$

2. **Upstream Boundary Condition ($j = 0$, $n = 1 \dots N_t$):**
   Linearly interpolated from the Excel-like table: $Q_0^{n+1} = Q_{\text{in}}(t^{n+1})$.
   - In TDMA row $j = 0$: $a_0 = 0, \; b_0 = 1, \; c_0 = 0, \; d_0 = Q_{\text{in}}(t^{n+1})$.

3. **Downstream Boundary Condition ($j = J-1$, $n = 1 \dots N_t$):**
   Provide a clean dropdown option in the UI:
   - **Option 1 (Default — Zero-Gradient / Free Outflow):**
     $$\left.\frac{\partial Q}{\partial x}\right|_{x=L} = 0 \implies Q_{J-1}^{n+1} - Q_{J-2}^{n+1} = 0$$
     - Explicit scheme: after updating interior nodes $1 \dots J-2$, set $Q_{J-1}^{n+1} = Q_{J-2}^{n+1}$.
     - Implicit / Crank–Nicolson TDMA row $j = J-1$: $a_{J-1} = -1, \; b_{J-1} = 1, \; c_{J-1} = 0, \; d_{J-1} = 0$.
   - **Option 2 (Fixed / Baseflow Downstream Discharge):**
     $$Q_{J-1}^{n+1} = Q_{\text{out}}$$
     - TDMA row $j = J-1$: $a_{J-1} = 0, \; b_{J-1} = 1, \; c_{J-1} = 0, \; d_{J-1} = Q_{\text{out}}$.

### Double Sweep (Thomas Algorithm / TDMA) Reference Implementation

```javascript
/**
 * Solves tridiagonal linear system A * x = d in O(J) operations.
 * a[j]*x[j-1] + b[j]*x[j] + c[j]*x[j+1] = d[j], for j = 0..J-1.
 */
function solveTridiagonalTDMA(a, b, c, d) {
  const J = b.length;
  const cPrime = new Float64Array(J);
  const dPrime = new Float64Array(J);
  const x = new Float64Array(J);

  // Forward Sweep (Elimination)
  cPrime[0] = c[0] / b[0];
  dPrime[0] = d[0] / b[0];
  for (let j = 1; j < J; j++) {
    const denom = b[j] - a[j] * cPrime[j - 1];
    if (Math.abs(denom) < 1e-15) return null; // Singular guard
    cPrime[j] = j < J - 1 ? c[j] / denom : 0;
    dPrime[j] = (d[j] - a[j] * dPrime[j - 1]) / denom;
  }

  // Backward Sweep (Substitution)
  x[J - 1] = dPrime[J - 1];
  for (let j = J - 2; j >= 0; j--) {
    x[j] = dPrime[j] - cPrime[j] * x[j + 1];
  }
  return x;
}
```

### Nonlinear Coefficient Linearization (Picard Iteration)

For Implicit BTBS and Crank–Nicolson at time step $n \to n+1$:
1. Initialize guess $Q_j^{(0)} = Q_j^n$ for all $j$.
2. For iteration $m = 0, 1, \dots, M_{\max} - 1$ (default $M_{\max} = 3$):
   - Evaluate reference discharge at node $j$:
     - **Single-pass explicit linearization ($M_{\max} = 1$):** $Q_{\text{ref},j} = Q_j^n$.
     - **Picard time-centered iteration ($M_{\max} \ge 2$):** $Q_{\text{ref},j} = \frac{1}{2}\left(Q_j^n + Q_j^{(m)}\right)$ (clamped $> 10^{-6}$).
   - Compute $c_{k,j} = \dfrac{1}{\alpha \beta Q_{\text{ref},j}^{\beta - 1}}$, $D_j = \dfrac{Q_{\text{ref},j}}{2 B S_0}$, $C_j = c_{k,j}\dfrac{\Delta t}{\Delta x}$, $r_j = D_j\dfrac{\Delta t}{(\Delta x)^2}$.
   - Assemble $(a, b, c, d)$ and solve $Q^{(m+1)} = \text{solveTridiagonalTDMA}(a, b, c, d)$.
   - Stop early if $\max_j \left|Q_j^{(m+1)} - Q_j^{(m)}\right| < 10^{-5}$.
3. Store $Q^{n+1} = Q^{(m+1)}$ and track running maxima `maxCr`, `maxR`, `maxPe`, `maxDphys`, and `maxDnum`.

---

## 5. Exact UI & Code Modification Checklist (Mapping to `kinematic_wave_solver.html`)

1. **Header & Formula Bar (`updateFormulaHeader`):**
   - Title: `1D Diffusive Wave Solver (Saint-Venant Approximation)`
   - Display $\frac{\partial Q}{\partial t} + c_k\frac{\partial Q}{\partial x} = D\frac{\partial^2 Q}{\partial x^2}$ alongside the active discrete equation for `explicit`, `implicit_btbs`, or `crank_nicolson`.
2. **Inputs Panel:**
   - Replace `#schemeSelect` options with:
     - `explicit`: `Explicit (FTBS Advection + Central Diffusion)`
     - `implicit`: `Implicit (BTBS Advection + Central Diffusion — TDMA)`
     - `crank_nicolson`: `Crank–Nicolson (2nd-Order Implicit — TDMA)`
   - Add **Downstream Boundary Condition ($x_J$)** dropdown (`Zero-Gradient: ∂Q/∂x = 0` vs. `Fixed Discharge Q_out`) and **Picard Nonlinear Linearization** toggle (`On: 3 iterations` / `Off: Explicit Q^n`).
   - Add a **Load Example (Mild-Slope Diffusive River)** button alongside the 7.2 km textbook channel (e.g., $S_0 = 0.0005$ where physical diffusion attenuation is pronounced).
3. **Solver (`Section 7`):**
   - Replace `solveKinematicWave(params)` with `solveDiffusiveWave(params)` + `solveTridiagonalTDMA(a, b, c, d)`.
   - Return the **exact same solution object shape** (`params, alpha, beta, dt_sec, J, Nt, xCoords, times, Q, bedElevations, depths, sectionPeakDepths, sectionPeakTimes, globalMaxDepth, maxCr, hasInvalidQ, peakQ, peakTime, warnings, infos`) plus diffusive diagnostics (`maxR, maxPe, maxDphys, maxDnum, maxCflDiff`).
   - Because the return contract stays identical, **Sections 8, 8B, 9 (Hydrograph Chart, Results Table, CSV Export, Animated Longitudinal Profile, Cross-Sectional View Grid, and both GIF89a Exporters) work with zero breaking changes**.
4. **Alerts & KPI Strip (`renderAlerts`, `renderKPIs`):**
   - Explicit stability alert checks `sol.maxCflDiff > 1.0` where `CflDiff = C_j + 2*r_j`.
   - Crank–Nicolson alert displays soft advisory when `sol.maxPe > 2.0 || sol.maxR > 1.0`.
   - Show $r_{\max}$ and $Pe_{\max}$ alongside $Cr_{\max}$ in the KPI strip.
5. **Space-Time Gridded Discretization Diagram (`Section 9B`):**
   - Add a 4th node marker in the legend & grid along column $j = J-1$ ($n \ge 1$) for **Downstream BC** (e.g., emerald square `■`).
   - Draw the scheme-accurate stencil overlay around selected node $(j, n)$:
     - **Explicit:** 4-point inverted-T stencil linking $(j-1, n-1), (j, n-1), (j+1, n-1) \to (j, n)$.
     - **Implicit BTBS+Central:** 4-point T-stencil linking $(j-1, n), (j+1, n), (j, n-1) \to (j, n)$.
     - **Crank–Nicolson:** 6-point I-shaped stencil spanning $(j-1..j+1)$ across rows $(n-1, n)$ with orange midpoint diamond at $(j, n - \frac{1}{2})$.

---

## 6. Ready-to-Use Prompt for Future Project

Copy and paste the prompt below alongside `kinematic_wave_solver.html` and this blueprint to generate the complete Diffusive Wave web application in one step:

> **Prompt:**  
> Using `kinematic_wave_solver.html` (v1.0 Final Reference) as the exact UI, layout, validation, animation, GIF89a export, and space-time grid template, build a single-file HTML/CSS/JS web app named `diffusive_wave_solver.html` that solves the **1D Diffusive Wave Approximation of the Saint-Venant Equations** ($\frac{\partial Q}{\partial t} + c_k\frac{\partial Q}{\partial x} = D\frac{\partial^2 Q}{\partial x^2}$, with $c_k = \frac{1}{\alpha\beta Q^{\beta-1}}$ and $D = \frac{Q}{2 B S_0}$) following `diffusive_wave_reference_blueprint.md`. Keep all existing inputs, Excel-like U/S BC table, hydrograph chart, CSV table, animated longitudinal water-level profile (`1×–100×` depth scale + GIF download), synchronized cross-sections grid (with per-section `y_peak` + DOM-matched GIF download), and interactive space-time gridded discretization picture (PNG download). Replace the solver with: (1) Explicit FTBS+Central Diffusion ($C_j + 2r_j \le 1$), (2) Implicit BTBS+Central Diffusion via TDMA, and (3) 2nd-order Crank–Nicolson via TDMA with Picard nonlinear iteration, plus downstream BC selection ($\partial Q/\partial x = 0$ or fixed $Q_{\text{out}}$), $r_{\max}/Pe_{\max}/D_{\text{num}}$ diagnostics, and scheme-accurate 4-point/6-point stencils on the discretization diagram.