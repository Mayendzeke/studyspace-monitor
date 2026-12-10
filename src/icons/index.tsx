// Study Space icon set ("Pencil & Wash"). Drop-in replacement for lucide-react:
// every icon the apps use is exported under the same name, with the same props (size, strokeWidth, color, className).
import { forwardRef, type ComponentType, type SVGProps } from "react";
import { ICON_DATA } from "./iconData";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
};
/** Same name as lucide-react's type so existing code keeps compiling. */
export type LucideIcon = ComponentType<IconProps>;
export type StudyIcon = LucideIcon;

function make(key: string, displayName: string): LucideIcon {
  const shape = ICON_DATA[key];
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
    { size = 24, strokeWidth = 1.75, color, className, absoluteStrokeWidth, ...rest },
    ref,
  ) {
    const px = typeof size === "number" ? size : Number.parseFloat(String(size)) || 24;
    const sw = absoluteStrokeWidth ? (Number(strokeWidth) * 24) / px : strokeWidth;
    const labelled = rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined;
    const inner = (
      <>
        {shape.w ? <path d={shape.w} stroke="none" opacity={0.32} transform="translate(1.1 1.1)" style={{ fill: "var(--ss-icon-wash, var(--mint, currentColor))" }} /> : null}
        <path d={shape.l} />
      </>
    );
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color ?? "currentColor"}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className ? `ss-icon ${className}` : "ss-icon"}
        aria-hidden={labelled ? undefined : true}
        focusable="false"
        {...rest}
      >
        {shape.t ? <g transform={shape.t}>{inner}</g> : inner}
      </svg>
    );
  });
  Icon.displayName = displayName;
  return Icon;
}

export const ArrowRight = make("arrow-right", "ArrowRight");
export const ArrowLeft = make("arrow-left", "ArrowLeft");
export const ArrowUp = make("arrow-up", "ArrowUp");
export const ArrowDown = make("arrow-down", "ArrowDown");
export const ArrowDownRight = make("arrow-down-right", "ArrowDownRight");
export const ArrowUpRight = make("arrow-up-right", "ArrowUpRight");
export const ChevronRight = make("chevron-right", "ChevronRight");
export const ChevronLeft = make("chevron-left", "ChevronLeft");
export const ChevronDown = make("chevron-down", "ChevronDown");
export const X = make("x", "X");
export const Plus = make("plus", "Plus");
export const Minus = make("minus", "Minus");
export const Check = make("check", "Check");
export const CheckCheck = make("check-check", "CheckCheck");
export const CheckCircle2 = make("check-circle-2", "CheckCircle2");
export const XCircle = make("x-circle", "XCircle");
export const AlertCircle = make("alert-circle", "AlertCircle");
export const AlertTriangle = make("alert-triangle", "AlertTriangle");
export const CircleHelp = make("circle-help", "CircleHelp");
export const Menu = make("menu", "Menu");
export const MoreHorizontal = make("more-horizontal", "MoreHorizontal");
export const Search = make("search", "Search");
export const ZoomIn = make("zoom-in", "ZoomIn");
export const ZoomOut = make("zoom-out", "ZoomOut");
export const Filter = make("filter", "Filter");
export const SlidersHorizontal = make("sliders-horizontal", "SlidersHorizontal");
export const Settings = make("settings", "Settings");
export const Settings2 = make("settings-2", "Settings2");
export const Cog = make("cog", "Cog");
export const LayoutDashboard = make("layout-dashboard", "LayoutDashboard");
export const PanelLeftClose = make("panel-left-close", "PanelLeftClose");
export const Maximize2 = make("maximize-2", "Maximize2");
export const Minimize2 = make("minimize-2", "Minimize2");
export const ExternalLink = make("external-link", "ExternalLink");
export const Link2 = make("link-2", "Link2");
export const LoaderCircle = make("loader-circle", "LoaderCircle");
export const RefreshCw = make("refresh-cw", "RefreshCw");
export const RotateCcw = make("rotate-ccw", "RotateCcw");
export const RotateCw = make("rotate-cw", "RotateCw");
export const Undo2 = make("undo-2", "Undo2");
export const Download = make("download", "Download");
export const Upload = make("upload", "Upload");
export const Share2 = make("share-2", "Share2");
export const Save = make("save", "Save");
export const Trash2 = make("trash-2", "Trash2");
export const Copy = make("copy", "Copy");
export const Delete = make("delete", "Delete");
export const Pencil = make("pencil", "Pencil");
export const Pen = make("pen", "Pen");
export const PenLine = make("pen-line", "PenLine");
export const Edit3 = make("edit-3", "Edit3");
export const Highlighter = make("highlighter", "Highlighter");
export const Eraser = make("eraser", "Eraser");
export const PenTool = make("pen-tool", "PenTool");
export const Paperclip = make("paperclip", "Paperclip");
export const Pin = make("pin", "Pin");
export const Eye = make("eye", "Eye");
export const LockKeyhole = make("lock-keyhole", "LockKeyhole");
export const KeyRound = make("key-round", "KeyRound");
export const LogOut = make("log-out", "LogOut");
export const Send = make("send", "Send");
export const Bell = make("bell", "Bell");
export const BellOff = make("bell-off", "BellOff");
export const BellRing = make("bell-ring", "BellRing");
export const Megaphone = make("megaphone", "Megaphone");
export const MessageCircle = make("message-circle", "MessageCircle");
export const MessageSquareHeart = make("message-square-heart", "MessageSquareHeart");
export const Mail = make("mail", "Mail");
export const WifiOff = make("wifi-off", "WifiOff");
export const Cloud = make("cloud", "Cloud");
export const CloudOff = make("cloud-off", "CloudOff");
export const Database = make("database", "Database");
export const Server = make("server", "Server");
export const GitBranch = make("git-branch", "GitBranch");
export const Workflow = make("workflow", "Workflow");
export const Bot = make("bot", "Bot");
export const Headset = make("headset", "Headset");
export const GraduationCap = make("graduation-cap", "GraduationCap");
export const School = make("school", "School");
export const Library = make("library", "Library");
export const BookOpen = make("book-open", "BookOpen");
export const BookOpenCheck = make("book-open-check", "BookOpenCheck");
export const Brain = make("brain", "Brain");
export const Atom = make("atom", "Atom");
export const FlaskConical = make("flask-conical", "FlaskConical");
export const Microscope = make("microscope", "Microscope");
export const Calculator = make("calculator", "Calculator");
export const Sigma = make("sigma", "Sigma");
export const Shapes = make("shapes", "Shapes");
export const Presentation = make("presentation", "Presentation");
export const Languages = make("languages", "Languages");
export const Type = make("type", "Type");
export const FileText = make("file-text", "FileText");
export const FileQuestion = make("file-question", "FileQuestion");
export const FileSignature = make("file-signature", "FileSignature");
export const FileSpreadsheet = make("file-spreadsheet", "FileSpreadsheet");
export const FileCheck2 = make("file-check-2", "FileCheck2");
export const FileUp = make("file-up", "FileUp");
export const ClipboardCheck = make("clipboard-check", "ClipboardCheck");
export const ClipboardList = make("clipboard-list", "ClipboardList");
export const FolderOpen = make("folder-open", "FolderOpen");
export const Image = make("image", "Image");
export const ImagePlus = make("image-plus", "ImagePlus");
export const Camera = make("camera", "Camera");
export const Video = make("video", "Video");
export const Mic = make("mic", "Mic");
export const Volume2 = make("volume-2", "Volume2");
export const Lightbulb = make("lightbulb", "Lightbulb");
export const Compass = make("compass", "Compass");
export const Globe = make("globe", "Globe");
export const MapPin = make("map-pin", "MapPin");
export const CalendarCheck = make("calendar-check", "CalendarCheck");
export const CalendarDays = make("calendar-days", "CalendarDays");
export const CalendarRange = make("calendar-range", "CalendarRange");
export const CalendarClock = make("calendar-clock", "CalendarClock");
export const Clock = make("clock", "Clock");
export const Clock3 = make("clock-3", "Clock3");
export const AlarmClock = make("alarm-clock", "AlarmClock");
export const Timer = make("timer", "Timer");
export const Target = make("target", "Target");
export const Trophy = make("trophy", "Trophy");
export const Award = make("award", "Award");
export const Crown = make("crown", "Crown");
export const Flame = make("flame", "Flame");
export const Zap = make("zap", "Zap");
export const Sparkles = make("sparkles", "Sparkles");
export const TrendingUp = make("trending-up", "TrendingUp");
export const Activity = make("activity", "Activity");
export const BarChart3 = make("bar-chart-3", "BarChart3");
export const Footprints = make("footprints", "Footprints");
export const Gamepad2 = make("gamepad-2", "Gamepad2");
export const Gift = make("gift", "Gift");
export const Heart = make("heart", "Heart");
export const HeartPulse = make("heart-pulse", "HeartPulse");
export const Smile = make("smile", "Smile");
export const UserRound = make("user-round", "UserRound");
export const Users = make("users", "Users");
export const UserPlus = make("user-plus", "UserPlus");
export const UserCheck = make("user-check", "UserCheck");
export const UserMinus = make("user-minus", "UserMinus");
export const Utensils = make("utensils", "Utensils");
export const Sprout = make("sprout", "Sprout");
export const Sun = make("sun", "Sun");
export const Moon = make("moon", "Moon");
export const LifeBuoy = make("life-buoy", "LifeBuoy");
export const Shuffle = make("shuffle", "Shuffle");
export const Grid3x3 = make("grid-3x3", "Grid3x3");
export const Layers = make("layers", "Layers");
export const Layers3 = make("layers-3", "Layers3");
export const Home = make("home", "Home");
export const Building2 = make("building-2", "Building2");
export const Briefcase = make("briefcase", "Briefcase");
export const BriefcaseBusiness = make("briefcase-business", "BriefcaseBusiness");
export const CreditCard = make("credit-card", "CreditCard");
export const Wallet = make("wallet", "Wallet");
export const ShieldCheck = make("shield-check", "ShieldCheck");
export const ShieldAlert = make("shield-alert", "ShieldAlert");
export const Flag = make("flag", "Flag");
export const Play = make("play", "Play");
export const Pause = make("pause", "Pause");
export const Square = make("square", "Square");
export const Ban = make("ban", "Ban");
export const Archive = make("archive", "Archive");
export const ArchiveRestore = make("archive-restore", "ArchiveRestore");
export const Palette = make("palette", "Palette");
export const Code2 = make("code-2", "Code2");
export const Edit = make("edit", "Edit");
export const Grid3X3 = make("grid-3x3", "Grid3X3");
export const Bookmark = make("bookmark", "Bookmark");
export const EyeOff = make("eye-off", "EyeOff");
export const Medal = make("medal", "Medal");
export const Puzzle = make("puzzle", "Puzzle");
export const Rocket = make("rocket", "Rocket");
export const Star = make("star", "Star");
