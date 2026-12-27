import { state, setState } from '../store.js';
import { icons } from '../icons.js';

export function mountMarket(container) {
  function render() {
    const isBundle = state.marketPackage === 'bundle';
    const q = state.marketQty;
    const revExtra = q.extraProfiles * 49;
    const revTeamOnly = q.teamProOnly * 100;
    const revSingleDrive = q.singleDriving * 180;
    const revTeamDrive = q.teamProDriving * 280;
    const monthlySubs = revTeamOnly + revSingleDrive + revTeamDrive;
    const totalWithOnce = monthlySubs + revExtra;

    container.innerHTML = `
      <div class="section-hero">
        <div class="eyebrow">Automotive engineering · Malaysia</div>
        <h1 class="section-h1">Market Potential &amp; Strategy</h1>
        <p class="section-desc">Help automotive teams decide which fuel consumption tests are worth running.</p>
      </div>

      <section class="market-section">
        <h2 class="market-h2">Business opportunity</h2>
        <div class="card-sub" style="margin-bottom:10px;">Make better use of limited test time</div>
        <div class="grid-3">
          <div class="card">
            <div class="persona-tag">01 · Problem</div>
            <h3 style="margin:6px 0;font-size:15px;">Limited access to test rigs</h3>
            <p class="card-sub" style="margin:0;">Engine dynamometers and LPG flow benches are expensive to book, forcing engineers to guess which operating points deserve physical runs.</p>
          </div>
          <div class="card">
            <div class="persona-tag">02 · Solution</div>
            <h3 style="margin:6px 0;font-size:15px;">Compare settings first</h3>
            <p class="card-sub" style="margin:0;">Transparent 27-rule Mamdani fuzzy simulation lets teams sweep RPM, throttle, and speed instantaneously with full rule traceability.</p>
          </div>
          <div class="card">
            <div class="persona-tag">03 · Value</div>
            <h3 style="margin:6px 0;font-size:15px;">Prioritise physical tests</h3>
            <p class="card-sub" style="margin:0;">Screen out poor operating windows digitally, export A/B CSV comparisons, and reserve rig hours for high-confidence candidates.</p>
          </div>
        </div>
      </section>

      <section class="market-section">
        <h2 class="market-h2">Target audience</h2>
        <div class="card-sub" style="margin-bottom:10px;">Primary automotive personas in Malaysia</div>
        <div class="grid-3">
          <div class="card persona-card">
            <div class="persona-tag">Manufacturing · Test engineer</div>
            <h3 style="margin:0;font-size:15.5px;">Amir, 33 · Automotive factory</h3>
            <p class="card-sub" style="margin:0;">Runs endurance &amp; LPG calibration checks before production sign-off. Needs fast A/B deltas and repeatable baseline exports.</p>
          </div>
          <div class="card persona-card">
            <div class="persona-tag">Research · Engine researcher</div>
            <h3 style="margin:0;font-size:15.5px;">Mei, 29 · Automotive lab</h3>
            <p class="card-sub" style="margin:0;">Publishes alternative-fuel efficiency studies. Values editable FAM matrices, membership equations, and direct paper citations.</p>
          </div>
          <div class="card persona-card">
            <div class="persona-tag">Fleet operations · Fleet supervisor</div>
            <h3 style="margin:0;font-size:15.5px;">Farah, 34 · Courier service</h3>
            <p class="card-sub" style="margin:0;">Coaches drivers on urban stop-and-go eco-driving. Uses the 3D Eco-Cruiser demo to demonstrate throttle &amp; gear efficiency visually.</p>
          </div>
        </div>
      </section>

      <section class="market-section">
        <div class="card-title-row">
          <div>
            <h2 class="market-h2">Revenue Model</h2>
            <div class="card-sub">Choose simulation package</div>
          </div>
          <div class="seg-group" id="mk-pkg-toggle">
            <button class="seg-btn ${!isBundle ? 'active' : ''}" data-pkg="engine">Engine Simulation</button>
            <button class="seg-btn ${isBundle ? 'active' : ''}" data-pkg="bundle">Engine Simulation + 3D Driving</button>
          </div>
        </div>

        <div class="grid-3">
          <div class="card pricing-card">
            <div class="persona-tag">Starter · Available now</div>
            <div class="price-big">Free</div>
            <div class="card-sub">Demo access · Toyota 5A-FE LPI-LPG profile, 27-rule lab, live curves &amp; CSV export.</div>
          </div>
          <div class="card pricing-card ${!isBundle ? 'featured' : ''}">
            <div class="persona-tag">Single profile · Proposed</div>
            <div class="price-big">${isBundle ? 'RM 180' : 'RM 49'}</div>
            <div class="card-sub">
              ${isBundle ? 'Per month + RM 49 once for one engine profile' : 'Once per extra engine profile'}
            </div>
            ${isBundle ? `<button class="btn-accent-outline" id="mk-try-drive" style="margin-top:auto;">Try the 3D Driving demo ${icons.arrowRight(13)}</button>` : ''}
          </div>
          <div class="card pricing-card featured">
            <div class="persona-tag">Team Pro · Proposed</div>
            <div class="price-big">${isBundle ? 'RM 280' : 'RM 100'}</div>
            <div class="card-sub">
              ${isBundle ? 'Per month · RM 100 + RM 180 driving' : 'Per company per month · shared rule bases &amp; unlimited exports'}
            </div>
            ${isBundle ? `<button class="btn-primary-sm" id="mk-try-drive-2" style="margin-top:auto;">Try the 3D Driving demo ${icons.arrowRight(13)}</button>` : ''}
          </div>
        </div>

        <div class="card" style="margin-top:14px;">
          <h3 class="card-title" style="margin-bottom:12px;">Estimate monthly revenue</h3>
          <div class="grid-2">
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Extra profiles sold (RM 49 once)</span>
                <span class="mono" style="color:var(--accent);font-weight:700;">${q.extraProfiles} → RM ${revExtra.toLocaleString()}</span>
              </div>
              <input type="range" min="0" max="50" value="${q.extraProfiles}" data-q="extraProfiles" />
            </div>
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Team Pro only (RM 100/mo)</span>
                <span class="mono" style="color:var(--accent);font-weight:700;">${q.teamProOnly} → RM ${revTeamOnly.toLocaleString()}</span>
              </div>
              <input type="range" min="0" max="50" value="${q.teamProOnly}" data-q="teamProOnly" />
            </div>
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Single Profile driving subscriptions (RM 180/mo)</span>
                <span class="mono" style="color:var(--accent);font-weight:700;">${q.singleDriving} → RM ${revSingleDrive.toLocaleString()}</span>
              </div>
              <input type="range" min="0" max="50" value="${q.singleDriving}" data-q="singleDriving" />
            </div>
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Team Pro with driving (RM 280/mo)</span>
                <span class="mono" style="color:var(--accent);font-weight:700;">${q.teamProDriving} → RM ${revTeamDrive.toLocaleString()}</span>
              </div>
              <input type="range" min="0" max="50" value="${q.teamProDriving}" data-q="teamProDriving" />
            </div>
          </div>

          <div class="rev-total-bar">
            <div>
              <div class="card-sub">Monthly subscriptions</div>
              <div class="price-big" style="font-size:24px;color:var(--accent);">RM ${monthlySubs.toLocaleString()}</div>
            </div>
            <div style="text-align:right;">
              <div class="card-sub">Total with one-time sales</div>
              <div class="price-big" style="font-size:24px;">RM ${totalWithOnce.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </section>

      <section class="market-section">
        <h2 class="market-h2" style="margin-bottom:10px;">Fuzzy SWOT analysis</h2>
        <div class="grid-2">
          <div class="card swot-card">
            <h3 style="color:var(--vh);">Strengths</h3>
            <ul>
              <li>Fully interpretable Mamdani 27-rule engine grounded in Setiyo &amp; Munahar (2017).</li>
              <li>Zero-install browser 3D engine cutaway + driving sandbox.</li>
              <li>Instant rule editing and CSV test-case comparison workflow.</li>
            </ul>
          </div>
          <div class="card swot-card">
            <h3 style="color:var(--lw);">Weaknesses</h3>
            <ul>
              <li>Currently calibrated for one baseline engine (Toyota 5A-FE LPI-LPG).</li>
              <li>Does not yet incorporate ambient temperature or fuel-quality sensor drift.</li>
              <li>Simulated outputs still require final dyno verification before certification.</li>
            </ul>
          </div>
          <div class="card swot-card">
            <h3 style="color:var(--accent);">Opportunities</h3>
            <ul>
              <li>Growing LPG/CNG &amp; hybrid retrofit interest across Malaysian fleets.</li>
              <li>Partnerships with polytechnics and university automotive labs.</li>
              <li>Expandable 3D Eco-Cruiser driver-training modules for courier fleets.</li>
            </ul>
          </div>
          <div class="card swot-card">
            <h3 style="color:var(--vl);">Threats</h3>
            <ul>
              <li>Established commercial dyno suites (GT-Power, AVL CRUISE) for enterprise OEMs.</li>
              <li>Long-term shift toward full battery-electric vehicles in urban delivery.</li>
              <li>Teams expecting hardware-in-the-loop OBD2 accuracy out of the box.</li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <h2 class="market-h2" style="margin-bottom:10px;">Growth roadmap</h2>
        <div class="grid-3">
          <div class="card">
            <div class="persona-tag">01 · MVP</div>
            <h3 style="margin:6px 0;font-size:15px;">Toyota 5A-FE</h3>
            <p class="card-sub" style="margin:0;">Ship interactive 27-rule workbench, A/B comparison CSV export, and 3D Eco-Cruiser proof of concept.</p>
          </div>
          <div class="card">
            <div class="persona-tag">02 · Beta</div>
            <h3 style="margin:6px 0;font-size:15px;">Partner test centres</h3>
            <p class="card-sub" style="margin:0;">Validate curves alongside university &amp; workshop dyno runs; collect telemetry error margins.</p>
          </div>
          <div class="card">
            <div class="persona-tag">03 · Commercial</div>
            <h3 style="margin:6px 0;font-size:15px;">More engine types</h3>
            <p class="card-sub" style="margin:0;">Add CamPro, VVT-i, diesel, and hybrid profiles with Team Pro shared rule libraries and fleet training.</p>
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll('#mk-pkg-toggle button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.marketPackage = btn.dataset.pkg;
        render();
      });
    });

    container.querySelectorAll('input[data-q]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        state.marketQty[inp.dataset.q] = Number(e.target.value);
        render();
      });
    });

    const d1 = container.querySelector('#mk-try-drive');
    const d2 = container.querySelector('#mk-try-drive-2');
    if (d1) d1.addEventListener('click', () => setState({ mode: 'game' }, 'mode'));
    if (d2) d2.addEventListener('click', () => setState({ mode: 'game' }, 'mode'));
  }

  render();
  return { update: () => {}, destroy: () => {} };
}
