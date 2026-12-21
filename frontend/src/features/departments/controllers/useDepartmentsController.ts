import { useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import type { Department } from "../types";

/** Dummy departments for the UI-only screen. */
const DUMMY_DEPARTMENTS: Department[] = [
  {
    id: "dept-1",
    name: "External Relations",
    description:
      "Builds partnerships with sponsors, guests, and other clubs to grow the club's network and opportunities.",
    color: "#5355D9",
    leaderName: "Yassine El Amrani",
    membersCount: 12,
  },
  {
    id: "dept-2",
    name: "Events & Logistics",
    description:
      "Plans club events from idea to delivery, handling schedules, venues, and on-the-day coordination.",
    color: "#2E9B6F",
    leaderName: "Salma Benali",
    membersCount: 18,
  },
  {
    id: "dept-3",
    name: "Media & Communication",
    description:
      "Creates content, manages social channels, and keeps members and followers informed about club news.",
    color: "#D97706",
    leaderName: "Omar Haddad",
    membersCount: 9,
  },
  {
    id: "dept-4",
    name: "Development",
    description:
      "Builds and maintains the club's digital tools and projects, supporting the team with technical solutions.",
    color: "#0E9FC6",
    leaderName: "Imane Kabbaj",
    membersCount: 7,
  },
];

/** Everything the departments view needs from the controller. */
export interface DepartmentsController {
  departments: Department[];
  query: string;
  handleQueryChange: (value: string) => void;
  handleCreateDepartment: () => void;
  handleViewDepartment: (departmentId: string) => void;
}

/**
 * Departments controller (UI only).
 *
 * It owns the dummy data and exposes handlers. Real data/loading will replace
 * this later; for now handlers only log.
 */
export function useDepartmentsController(): DepartmentsController {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  function handleQueryChange(value: string) {
    console.log("departments:query", value);
    setQuery(value);
  }

  function handleCreateDepartment() {
    console.log("departments:create");
  }

  function handleViewDepartment(departmentId: string) {
    console.log("departments:view", departmentId);
    navigate(`/departments/${departmentId}`);
  }

  const normalizedQuery = query.trim().toLowerCase();
  const departments = normalizedQuery
    ? DUMMY_DEPARTMENTS.filter((department) => {
        const haystack = `${department.name} ${department.description} ${department.leaderName}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : DUMMY_DEPARTMENTS;

  return {
    departments,
    query,
    handleQueryChange,
    handleCreateDepartment,
    handleViewDepartment,
  };
}

export default useDepartmentsController;
