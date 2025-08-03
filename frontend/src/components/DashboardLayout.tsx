import React, { useState } from 'react';
import styled from 'styled-components';
import { useAuth } from '../contexts/AuthContext';
import { 
  Home, 
  Receipt, 
  BarChart3, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  User
} from 'lucide-react';

const LayoutContainer = styled.div`
  display: flex;
  min-height: 100vh;
  background: #f9fafb;
`;

const Sidebar = styled.aside<{ $isOpen: boolean }>`
  background: white;
  width: 250px;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
  transition: transform 0.3s ease;
  position: fixed;
  height: 100vh;
  z-index: 1000;
  
  @media (max-width: 768px) {
    transform: translateX(${props => props.$isOpen ? '0' : '-100%'});
  }
  
  @media (min-width: 769px) {
    position: static;
    transform: none;
  }
`;

const SidebarHeader = styled.div`
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
`;

const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
`;

const LogoIcon = styled.div`
  background: #3b82f6;
  color: white;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
`;

const LogoText = styled.span`
  font-weight: 600;
  color: #1f2937;
  font-size: 1.125rem;
`;

const Navigation = styled.nav`
  padding: 1rem 0;
`;

const NavList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;

const NavItem = styled.li`
  margin: 0;
`;

const NavLink = styled.button<{ $active?: boolean }>`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.5rem;
  color: ${props => props.$active ? '#3b82f6' : '#6b7280'};
  background: ${props => props.$active ? '#eff6ff' : 'transparent'};
  border: none;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.875rem;

  &:hover {
    color: #3b82f6;
    background: #eff6ff;
  }

  svg {
    width: 20px;
    height: 20px;
  }
`;

const UserSection = styled.div`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 1rem;
  border-top: 1px solid #e5e7eb;
`;

const UserInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
`;

const UserAvatar = styled.div`
  width: 32px;
  height: 32px;
  background: #e5e7eb;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b7280;
`;

const UserDetails = styled.div`
  flex: 1;
`;

const UserName = styled.div`
  font-weight: 500;
  color: #1f2937;
  font-size: 0.875rem;
`;

const UserEmail = styled.div`
  color: #6b7280;
  font-size: 0.75rem;
`;

const LogoutButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  color: #dc2626;
  background: transparent;
  border: 1px solid #fecaca;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.875rem;

  &:hover {
    background: #fef2f2;
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

const MainContent = styled.main`
  flex: 1;
  
  @media (max-width: 768px) {
    margin-left: 0;
  }
  
  @media (min-width: 769px) {
    margin-left: 250px;
  }
`;

const TopBar = styled.header`
  background: white;
  border-bottom: 1px solid #e5e7eb;
  padding: 1rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  
  @media (min-width: 769px) {
    display: none;
  }
`;

const MenuButton = styled.button`
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 8px;
  transition: all 0.2s;

  &:hover {
    background: #f3f4f6;
    color: #1f2937;
  }

  svg {
    width: 24px;
    height: 24px;
  }
`;

const Overlay = styled.div<{ $isOpen: boolean }>`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
  display: ${props => props.$isOpen ? 'block' : 'none'};
  
  @media (min-width: 769px) {
    display: none;
  }
`;

interface DashboardLayoutProps {
  children: React.ReactNode;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { state, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  const navigation = [
    { name: 'Dashboard', icon: Home, active: true },
    { name: 'Receipts', icon: Receipt, active: false },
    { name: 'Analytics', icon: BarChart3, active: false },
    { name: 'Settings', icon: Settings, active: false },
  ];

  return (
    <LayoutContainer>
      <Overlay $isOpen={sidebarOpen} onClick={closeSidebar} />
      
      <Sidebar $isOpen={sidebarOpen}>
        <SidebarHeader>
          <Logo>
            <LogoIcon>E</LogoIcon>
            <LogoText>Expense Tracker</LogoText>
          </Logo>
        </SidebarHeader>

        <Navigation>
          <NavList>
            {navigation.map((item) => (
              <NavItem key={item.name}>
                <NavLink $active={item.active} onClick={closeSidebar}>
                  <item.icon />
                  {item.name}
                </NavLink>
              </NavItem>
            ))}
          </NavList>
        </Navigation>

        <UserSection>
          <UserInfo>
            <UserAvatar>
              <User size={16} />
            </UserAvatar>
            <UserDetails>
              <UserName>{state.user?.name}</UserName>
              <UserEmail>{state.user?.email}</UserEmail>
            </UserDetails>
          </UserInfo>
          <LogoutButton onClick={handleLogout}>
            <LogOut />
            Sign Out
          </LogoutButton>
        </UserSection>
      </Sidebar>

      <MainContent>
        <TopBar>
          <MenuButton onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X /> : <Menu />}
          </MenuButton>
          <Logo>
            <LogoIcon>E</LogoIcon>
            <LogoText>Expense Tracker</LogoText>
          </Logo>
          <div /> {/* Spacer */}
        </TopBar>
        
        {children}
      </MainContent>
    </LayoutContainer>
  );
};

export default DashboardLayout;