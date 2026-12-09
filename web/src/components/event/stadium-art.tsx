export function StadiumArt() {
  return (
    <svg
      viewBox="0 0 640 420"
      role="img"
      aria-label="Sơ đồ sân vận động với bốn khán đài, khu VIP và GA"
      className="mx-auto w-full max-w-[620px]"
    >
      <title>Sơ đồ sân Mỹ Đình</title>
      <rect x="20" y="20" width="600" height="380" rx="24" fill="#0B1B2B" stroke="#C99700" />
      <ellipse cx="320" cy="220" rx="250" ry="145" fill="none" stroke="#1E3A5F" strokeWidth="30" />
      <ellipse cx="320" cy="220" rx="225" ry="122" fill="#0B1B2B" stroke="#C99700" />
      <rect x="230" y="286" width="180" height="68" rx="14" fill="#1E3A5F" />
      <text x="320" y="326" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="600">
        SÂN KHẤU
      </text>
      <ellipse cx="320" cy="220" rx="118" ry="52" fill="#0F2536" stroke="#1E3A5F" />
      <text x="320" y="226" textAnchor="middle" fill="#D8C3A5" fontSize="14">
        Mặt sân
      </text>
      <text x="320" y="62" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="600">
        KHÁN ĐÀI A
      </text>
      <text x="320" y="392" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="600">
        KHÁN ĐÀI C
      </text>
      <text x="70" y="226" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="600" transform="rotate(-90 70 226)">
        KHÁN ĐÀI B
      </text>
      <text x="570" y="226" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="600" transform="rotate(90 570 226)">
        KHÁN ĐÀI D
      </text>
      <rect x="250" y="120" width="140" height="34" rx="17" fill="#0B1B2B" />
      <text x="320" y="142" textAnchor="middle" fill="#E8C86A" fontSize="13" fontWeight="600">
        VIP
      </text>
      <rect x="250" y="350" width="140" height="24" rx="12" fill="#0B1B2B" />
      <text x="320" y="367" textAnchor="middle" fill="#E8C86A" fontSize="11" fontWeight="600">
        GA
      </text>
    </svg>
  );
}
