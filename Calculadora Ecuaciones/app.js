/* ========== Helpers ========== */
function $(id){ return document.getElementById(id); }

function setStatus(el, msg, ok=true){
  el.textContent = msg;
  el.style.borderColor = ok ? "rgba(255,255,255,0.16)" : "rgba(255,120,120,0.55)";
  el.style.background = ok ? "rgba(255,255,255,0.10)" : "rgba(255,80,80,0.12)";
}

function sanitizeExpr(s){
  if(!s) return "";
  // Nerdamer entiende "log" como ln; convertimos ln -> log por comodidad del usuario
  return s
    .replaceAll(" ", "")
    .replaceAll("LN(", "log(")
    .replaceAll("ln(", "log(")
    .replaceAll("π", "pi")
    .replaceAll("PI", "pi");
}

function toLatex(exprStr){
  // Nerdamer puede convertir a LaTeX
  return nerdamer(exprStr).toTeX();
}

function renderLatex(targetEl, latexBlock){
  targetEl.innerHTML = latexBlock;
  if(window.MathJax && window.MathJax.typesetPromise){
    MathJax.typesetPromise([targetEl]).catch(()=>{});
  }
}

/* ========== Tabs ========== */
document.addEventListener("DOMContentLoaded", () => {
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach(btn => {
    btn.addEventListener("click", () => {
      tabs.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      const allPanels = document.querySelectorAll(".panel");
      allPanels.forEach(p => p.classList.remove("active"));
      $(btn.dataset.tab).classList.add("active");
    });
  });

  // Buttons
  $("solveSeparable").addEventListener("click", solveSeparable);
  $("demoSeparable").addEventListener("click", demoSeparable);
  $("clearSeparable").addEventListener("click", clearSeparable);

  $("solveExact").addEventListener("click", solveExact);
  $("demoExact").addEventListener("click", demoExact);
  $("clearExact").addEventListener("click", clearExact);

  // Init
  demoSeparable();
});

/* ========== Separable: y' = f(x) g(y) ========== */
function demoSeparable(){
  $("fx").value = "x^2 + 1";
  $("gy").value = "y";
  setStatus($("sepStatus"), "Ejemplo cargado");
  renderLatex($("sepLatex"), `<div class="muted">Presiona <b>Resolver</b> para ver el procedimiento.</div>`);
}

function clearSeparable(){
  $("fx").value = "";
  $("gy").value = "";
  setStatus($("sepStatus"), "Limpio");
  renderLatex($("sepLatex"), "");
}

function solveSeparable(){
  const status = $("sepStatus");
  const out = $("sepLatex");

  try{
    const fxRaw = sanitizeExpr($("fx").value);
    const gyRaw = sanitizeExpr($("gy").value);

    if(!fxRaw || !gyRaw){
      setStatus(status, "Faltan datos (f(x) y g(y))", false);
      return;
    }

    // Integrales
    // ∫ (1/g(y)) dy = ∫ f(x) dx + C
    const invGy = `1/(${gyRaw})`;
    const Iy = nerdamer(`integrate(${invGy}, y)`).toString();
    const Ix = nerdamer(`integrate(${fxRaw}, x)`).toString();

    const latex = `
      <div>
        <p>EDO dada:</p>
        \\[
          \\frac{dy}{dx} = (${toLatex(fxRaw)})(${toLatex(gyRaw)})
        \\]
        <p>Separamos variables:</p>
        \\[
          \\frac{1}{${toLatex(gyRaw)}}\\,dy = ${toLatex(fxRaw)}\\,dx
        \\]
        <p>Integramos ambos lados:</p>
        \\[
          \\int \\frac{1}{${toLatex(gyRaw)}}\\,dy = \\int ${toLatex(fxRaw)}\\,dx
        \\]
        \\[
          ${toLatex(Iy)} = ${toLatex(Ix)} + C
        \\]
        <p><b>Solución implícita:</b></p>
        \\[
          ${toLatex(Iy)} - ${toLatex(Ix)} = C
        \\]
      </div>
    `;

    setStatus(status, "Resuelto ✅");
    renderLatex(out, latex);
  }
  catch(err){
    setStatus(status, "Error: revisa la sintaxis (usa * y ^)", false);
    renderLatex(out, `<pre style="white-space:pre-wrap; color: rgba(255,255,255,0.85)">${String(err)}</pre>`);
  }
}

/* ========== Exact: M dx + N dy = 0 ========== */
function demoExact(){
  $("Mxy").value = "2*x*y + 1";
  $("Nxy").value = "x^2 + 3*y^2";
  setStatus($("exStatus"), "Ejemplo cargado");
  renderLatex($("exLatex"), `<div class="muted">Presiona <b>Verificar y resolver</b>.</div>`);
}

function clearExact(){
  $("Mxy").value = "";
  $("Nxy").value = "";
  setStatus($("exStatus"), "Limpio");
  renderLatex($("exLatex"), "");
}

function solveExact(){
  const status = $("exStatus");
  const out = $("exLatex");

  try{
    const M = sanitizeExpr($("Mxy").value);
    const N = sanitizeExpr($("Nxy").value);

    if(!M || !N){
      setStatus(status, "Faltan datos (M y N)", false);
      return;
    }

    const My = nerdamer(`diff(${M}, y)`).toString();
    const Nx = nerdamer(`diff(${N}, x)`).toString();

    // Checamos exactitud: My - Nx == 0 (simplificado)
    const diffCheck = nerdamer(`simplify((${My})-(${Nx}))`).toString();
    const isExact = diffCheck === "0";

    if(!isExact){
      const latexNot = `
        <div>
          <p>Comparamos derivadas parciales:</p>
          \\[
            M_y = ${toLatex(My)}, \\quad N_x = ${toLatex(Nx)}
          \\]
          \\[
            M_y - N_x = ${toLatex(diffCheck)} \\neq 0
          \\]
          <p><b>No es exacta</b> (con estos M y N). Si tu profe pide factor integrante, eso ya es otro módulo.</p>
        </div>
      `;
      setStatus(status, "No exacta ❌", false);
      renderLatex(out, latexNot);
      return;
    }

    // Si es exacta: existe F(x,y) tal que F_x = M y F_y = N
    // 1) Integramos M respecto a x: F = ∫ M dx + h(y)
    const intMdx = nerdamer(`integrate(${M}, x)`).toString(); // esto es ∫M dx
    // 2) Derivamos respecto a y: (∫M dx)_y + h'(y) = N  => h'(y) = N - d/dy(∫M dx)
    const dIntMdy = nerdamer(`diff(${intMdx}, y)`).toString();
    const hprime = nerdamer(`simplify((${N})-(${dIntMdy}))`).toString();
    const h = nerdamer(`integrate(${hprime}, y)`).toString();

    // F final:
    const F = nerdamer(`simplify((${intMdx}) + (${h}))`).toString();

    const latexOk = `
      <div>
        <p>EDO dada:</p>
        \\[
          (${toLatex(M)})\\,dx + (${toLatex(N)})\\,dy = 0
        \\]
        <p>Verificamos exactitud:</p>
        \\[
          M_y = ${toLatex(My)}, \\quad N_x = ${toLatex(Nx)} \\Rightarrow M_y-N_x = 0
        \\]
        <p>Entonces es exacta y existe \(F(x,y)\) tal que \(dF = M\\,dx + N\\,dy\).</p>

        <p>Integramos \(M\) respecto a \(x\):</p>
        \\[
          F(x,y) = \\int M\\,dx + h(y) = ${toLatex(intMdx)} + h(y)
        \\]

        <p>Derivamos respecto a \(y\) y lo igualamos a \(N\):</p>
        \\[
          \\frac{\\partial}{\\partial y}\\left(${toLatex(intMdx)}\\right) + h'(y) = ${toLatex(N)}
        \\]
        \\[
          h'(y) = ${toLatex(hprime)}
        \\]
        \\[
          h(y) = ${toLatex(h)} + C_1
        \\]

        <p>Potencial final:</p>
        \\[
          F(x,y) = ${toLatex(F)}
        \\]

        <p><b>Solución implícita:</b></p>
        \\[
          ${toLatex(F)} = C
        \\]
      </div>
    `;

    setStatus(status, "Exacta y resuelta ✅");
    renderLatex(out, latexOk);
  }
  catch(err){
    setStatus(status, "Error: revisa la sintaxis (usa * y ^)", false);
    renderLatex(out, `<pre style="white-space:pre-wrap; color: rgba(255,255,255,0.85)">${String(err)}</pre>`);
  }
}
