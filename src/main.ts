import { createApp } from 'vue';
import {
  Button,
  Checkbox,
  Navbar,
  Popup,
  Radio,
  RadioGroup,
  Tabbar,
  TabbarItem,
  TabPane,
  Tabs,
  Tag,
  Textarea,
} from '@nutui/nutui';
import '@nutui/nutui/dist/style.css';
import App from './App.vue';
import './styles/global.css';

const app = createApp(App);

[Button, Checkbox, Navbar, Popup, Radio, RadioGroup, Tabbar, TabbarItem, TabPane, Tabs, Tag, Textarea].forEach(
  (component) => {
    app.use(component);
  },
);

app.mount('#app');
