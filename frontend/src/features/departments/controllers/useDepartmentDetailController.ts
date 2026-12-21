import { useNavigate, useParams } from "../../../app/router/useRouter";
import type { DepartmentDetail } from "../types";

/**
 * Dummy detail records. Keys match the ids used by the departments list so
 * `/departments/dept-1` ... `/departments/dept-4` can be opened directly.
 */
const DUMMY_DEPARTMENT_DETAILS: Record<string, DepartmentDetail> = {
  "dept-1": {
    id: "dept-1",
    name: "External Relations",
    description:
      "Builds partnerships with sponsors, guests, and other clubs to grow the club's network and opportunities.",
    color: "#5355D9",
    leaderName: "Yassine El Amrani",
    membersCount: 12,
    email: "external@nadeena.club",
    meetingSchedule: "Every Tuesday · 18:30",
    focusAreas: ["Partnerships", "Sponsorship", "Community outreach"],
    events: [
      {
        id: "evt-er-1",
        title: "Partner meetup: Spring edition",
        date: "12 Apr · 19:00",
        location: "Main hall",
        status: "approved",
      },
      {
        id: "evt-er-2",
        title: "Sponsor visit preparation",
        date: "28 Apr · 16:00",
        location: "Club office",
        status: "in_progress",
      },
    ],
    members: [
      { id: "mem-er-1", fullName: "Yassine El Amrani", position: "Department leader", email: "yassine@uni.edu" },
      { id: "mem-er-2", fullName: "Lina Bouchaib", position: "Partnerships coordinator", email: "lina@uni.edu" },
      { id: "mem-er-3", fullName: "Mehdi Idrissi", position: "Sponsorship associate", email: "mehdi@uni.edu" },
      { id: "mem-er-4", fullName: "Nora El Fassi", position: "Outreach member", email: "nora@uni.edu" },
    ],
  },
  "dept-2": {
    id: "dept-2",
    name: "Events & Logistics",
    description:
      "Plans club events from idea to delivery, handling schedules, venues, and on-the-day coordination.",
    color: "#2E9B6F",
    leaderName: "Salma Benali",
    membersCount: 18,
    email: "events@nadeena.club",
    meetingSchedule: "Every Wednesday · 17:00",
    focusAreas: ["Planning", "Venues", "On-site delivery"],
    events: [
      {
        id: "evt-el-1",
        title: "Annual club gathering",
        date: "05 May · 14:00",
        location: "University campus",
        status: "approved",
      },
      {
        id: "evt-el-2",
        title: "Volunteer briefing",
        date: "02 May · 18:00",
        location: "Meeting room B",
        status: "suggested",
      },
      {
        id: "evt-el-3",
        title: "Setup and rehearsal",
        date: "04 May · 10:00",
        location: "Main hall",
        status: "in_progress",
      },
    ],
    members: [
      { id: "mem-el-1", fullName: "Salma Benali", position: "Department leader", email: "salma@uni.edu" },
      { id: "mem-el-2", fullName: "Karim Nassiri", position: "Logistics coordinator", email: "karim@uni.edu" },
      { id: "mem-el-3", fullName: "Aya Moumen", position: "Scheduling associate", email: "aya@uni.edu" },
      { id: "mem-el-4", fullName: "Bilal Amrani", position: "Volunteer lead", email: "bilal@uni.edu" },
    ],
  },
  "dept-3": {
    id: "dept-3",
    name: "Media & Communication",
    description:
      "Creates content, manages social channels, and keeps members and followers informed about club news.",
    color: "#D97706",
    leaderName: "Omar Haddad",
    membersCount: 9,
    email: "media@nadeena.club",
    meetingSchedule: "Every Thursday · 16:30",
    focusAreas: ["Content", "Social media", "Brand"],
    events: [
      {
        id: "evt-mc-1",
        title: "Campaign kickoff: Club stories",
        date: "18 Apr · 11:00",
        location: "Studio",
        status: "approved",
      },
      {
        id: "evt-mc-2",
        title: "Photography workshop",
        date: "24 Apr · 15:00",
        location: "Library",
        status: "suggested",
      },
    ],
    members: [
      { id: "mem-mc-1", fullName: "Omar Haddad", position: "Department leader", email: "omar@uni.edu" },
      { id: "mem-mc-2", fullName: "Sofia Rahmani", position: "Content editor", email: "sofia@uni.edu" },
      { id: "mem-mc-3", fullName: "Zineb Allami", position: "Social media manager", email: "zineb@uni.edu" },
      { id: "mem-mc-4", fullName: "Ali Tazi", position: "Photographer", email: "ali@uni.edu" },
    ],
  },
  "dept-4": {
    id: "dept-4",
    name: "Development",
    description:
      "Builds and maintains the club's digital tools and projects, supporting the team with technical solutions.",
    color: "#0E9FC6",
    leaderName: "Imane Kabbaj",
    membersCount: 7,
    email: "dev@nadeena.club",
    meetingSchedule: "Every Friday · 19:00",
    focusAreas: ["Web app", "Automation", "Technical support"],
    events: [
      {
        id: "evt-dev-1",
        title: "Product sync: member portal",
        date: "20 Apr · 18:00",
        location: "Online",
        status: "in_progress",
      },
    ],
    members: [
      { id: "mem-dev-1", fullName: "Imane Kabbaj", position: "Department leader", email: "imane@uni.edu" },
      { id: "mem-dev-2", fullName: "Tariq Benjelloun", position: "Frontend developer", email: "tariq@uni.edu" },
      { id: "mem-dev-3", fullName: "Hajar Idrissi", position: "Backend developer", email: "hajar@uni.edu" },
      { id: "mem-dev-4", fullName: "Youssef Alaoui", position: "QA associate", email: "youssef@uni.edu" },
    ],
  },
};

/** Everything the department detail view needs from the controller. */
export interface DepartmentDetailController {
  /** Id read from `/departments/:department_id`. */
  departmentId: string | undefined;
  /** Dummy record, or null when the id is unknown. */
  department: DepartmentDetail | null;
  handleBackToDepartments: () => void;
  handleAddEvent: () => void;
  handleViewAllEvents: () => void;
  handleViewEvent: (eventId: string) => void;
  handleViewMembers: () => void;
  handleViewMember: (memberId: string) => void;
}

/**
 * Department detail controller (UI only).
 *
 * Reads the route param, selects dummy data, and logs action handlers.
 */
export function useDepartmentDetailController(): DepartmentDetailController {
  const { department_id } = useParams();
  const navigate = useNavigate();

  const department = department_id ? DUMMY_DEPARTMENT_DETAILS[department_id] ?? null : null;

  function handleBackToDepartments() {
    console.log("department-detail:back");
    navigate("/departments");
  }

  function handleAddEvent() {
    console.log("department-detail:add-event", department_id);
  }

  function handleViewAllEvents() {
    console.log("department-detail:view-all-events", department_id);
  }

  function handleViewEvent(eventId: string) {
    console.log("department-detail:view-event", eventId);
  }

  function handleViewMembers() {
    console.log("department-detail:view-members", department_id);
  }

  function handleViewMember(memberId: string) {
    console.log("department-detail:view-member", memberId);
  }

  return {
    departmentId: department_id,
    department,
    handleBackToDepartments,
    handleAddEvent,
    handleViewAllEvents,
    handleViewEvent,
    handleViewMembers,
    handleViewMember,
  };
}

export default useDepartmentDetailController;
