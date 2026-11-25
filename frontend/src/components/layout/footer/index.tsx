import styles from './index.module.css';
const Footer = () => {
    return <footer className={styles.footer} aria-label="网站备案信息">
        <a href="https://beian.miit.gov.cn/">蜀ICP备2026055589号-1</a>
        <a href="https://beian.miit.gov.cn/">京公网安备暂时 xxxxx 号</a>
    </footer >
}
export default Footer;