import { Link } from "react-router"

const Logo = ({ to = "/", size = 36, showText = true }) => (
    <Link to={to} className="logo" aria-label="SkillSaarthi AI home">
        <img src="/logo.svg" width={size} height={size} alt="" />
        {showText && <span className="logo__text">SkillSaarthi <b>AI</b></span>}
    </Link>
)

export default Logo
