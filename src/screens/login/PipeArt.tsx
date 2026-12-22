/** Hình nền trang đăng nhập: mạng ống của một vùng, nước chảy trong ống, một điểm rò đang lan. Chỉ để trang trí. */

const TRUNK = "M-40 180H200L300 280V560L420 680H1000"
const BRANCHES = [
  "M300 330H520L600 250V-40",
  "M600 250H820L880 190H1000",
  "M520 330L620 430H1000",
  "M300 480H480L560 560V680",
  "M820 430V680",
  "M200 180V-40",
  "M300 560H120L40 640V960",
  "M700 680L760 740V960",
  "M420 680V960",
]
const STUBS =
  "M380 330V270M450 330V390M60 180V240M130 180V120M600 120H540M600 60H660M700 250V310M760 250V190M700 430V370M900 430V490M820 540H880M820 610H760M390 480V420M440 480V540M560 620H500M200 560V500M150 560V620M40 740H100M40 820H-20M520 680V740M600 680V740M760 820H820M900 680V740M420 780H480M420 850H360"

/** Nút giao; đồng hồ tổng đặt ở đầu các nhánh. */
const NODES = [
  [200, 180],
  [300, 480],
  [600, 250],
  [560, 680],
  [820, 430],
  [420, 680],
]
const METERS = [
  [300, 330],
  [820, 680],
  [300, 560],
]

export function PipeArt() {
  return (
    <svg className="lart" viewBox="0 0 960 920" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g className="zones">
        <path d="M330 360H510L610 460H790V650H590V550L490 450H330z" />
        <path d="M330 20H570V240L510 300H330L230 170V20z" />
        <path d="M630 20H930V180L870 220H630z" />
        <path d="M80 710L140 590H290L390 690V890H80z" />
      </g>
      {/* mỗi lớp một nhóm mờ chung, để chỗ ống giao nhau không bị đậm lên */}
      <g className="stubs">
        <path d={STUBS} />
      </g>
      <g className="pipes">
        <path d={TRUNK} strokeWidth="18" />
        {BRANCHES.map((d) => (
          <path key={d} d={d} strokeWidth="10" />
        ))}
      </g>
      <g className="flow">
        <path d={TRUNK} strokeWidth="4" />
        {BRANCHES.map((d) => (
          <path key={d} d={d} strokeWidth="2.5" />
        ))}
      </g>
      <g className="nodes">
        {NODES.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="8" />
        ))}
      </g>
      {METERS.map(([x, y]) => (
        <g key={`${x},${y}`} className="meter" transform={`translate(${x} ${y})`}>
          <circle r="24" />
          <path d="M-10 6a11.5 11.5 0 1 1 20 0M0 1l5-6" />
        </g>
      ))}
      <g className="leak" transform="translate(710 430)">
        <circle className="wave" r="70" />
        <circle className="wave w2" r="70" />
        <circle className="wave w3" r="70" />
        <circle className="dot" r="11" />
      </g>
    </svg>
  )
}
