import { createRouter, createWebHistory } from "vue-router";
import Braindump from "./components/braindump.vue";
import Timer from "./components/timer.vue";
import Todo from "./components/to-do.vue";
import Dashboard from "./components/dashboard.vue";
import WidgetHeader from "./components/widgetHeader.vue";
import TaskManagerWidget from "./components/taskManagerWidget.vue";
import ListMaker from "./components/listMaker.vue";

const routes = [
  {
    path: "/",
    redirect: "/dashboard",
  },
  {
    path: "/dashboard",
    name: "dashboard",
    component: Dashboard,
  },
  {
    path: "/braindump",
    name: "braindump",
    component: Braindump,
  },
  {
    path: "/timer",
    name: "timer",
    component: Timer,
  },
  {
    path: "/todo",
    name: "todo",
    component: Todo,
  },
  {
    path: "/widgetheader",
    name: "widgetheader",
    component: WidgetHeader,
  },
  {
    path: "/taskmanager",
    name: "taskmanager",
    component: TaskManagerWidget,
  },
  {
    path: "/listmaker",
    name: "listmaker",
    component: ListMaker,
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
